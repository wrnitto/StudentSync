#!/usr/bin/env bash
# Run once in AWS CloudShell while signed in to the AWS console.
# Creates a least-privilege deploy role for StudentSync, a $5/month budget alert,
# and prints 12-hour temporary credentials (no long-lived access key is left behind).
# Create the Amplify Gen 3 app "studentsync" in the console first (GitHub authorization).
#   Usage: bash setup-deployer.sh you@example.com
set -euo pipefail

EMAIL="${1:?Usage: bash setup-deployer.sh <email for budget alerts>}"
LAMBDA_ROLE=studentsync-api-lambda-role
ROLE=StudentSyncDeployRole
POLICY=StudentSyncDeployPolicy
HOP_USER=studentsync-deploy-hop
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
CALLER=$(aws sts get-caller-identity --query Arn --output text)
DIR="$(cd "$(dirname "$0")" && pwd)"

echo "Account $ACCOUNT, signed in as $CALLER"

fill() { sed -e "s/ACCOUNT_ID/$ACCOUNT/g" "$DIR/$1"; }

# Pre-created Lambda execution role: the deployer can pass it but can never create or edit roles.
if ! aws iam get-role --role-name "$LAMBDA_ROLE" >/dev/null 2>&1; then
  aws iam create-role --role-name "$LAMBDA_ROLE" \
    --assume-role-policy-document "file://$DIR/lambda-role-trust.json" >/dev/null
  echo "Created role $LAMBDA_ROLE"
fi
aws iam put-role-policy --role-name "$LAMBDA_ROLE" --policy-name StudentSyncLambdaLogs \
  --policy-document "$(fill lambda-role-policy.json)"

POLICY_ARN="arn:aws:iam::$ACCOUNT:policy/$POLICY"
if ! aws iam get-policy --policy-arn "$POLICY_ARN" >/dev/null 2>&1; then
  aws iam create-policy --policy-name "$POLICY" \
    --policy-document "$(fill iam-deploy-policy.json)" >/dev/null
  echo "Created policy $POLICY"
fi

TRUST=$(cat <<JSON
{"Version":"2012-10-17","Statement":[{"Effect":"Allow",
 "Principal":{"AWS":"arn:aws:iam::$ACCOUNT:root"},"Action":"sts:AssumeRole"}]}
JSON
)
if ! aws iam get-role --role-name "$ROLE" >/dev/null 2>&1; then
  aws iam create-role --role-name "$ROLE" --max-session-duration 43200 \
    --assume-role-policy-document "$TRUST" >/dev/null
  echo "Created role $ROLE"
fi
aws iam attach-role-policy --role-name "$ROLE" --policy-arn "$POLICY_ARN"
ROLE_ARN="arn:aws:iam::$ACCOUNT:role/$ROLE"

if ! aws budgets describe-budget --account-id "$ACCOUNT" --budget-name StudentSync-5USD >/dev/null 2>&1; then
  aws budgets create-budget --account-id "$ACCOUNT" \
    --budget '{"BudgetName":"StudentSync-5USD","BudgetLimit":{"Amount":"5","Unit":"USD"},"TimeUnit":"MONTHLY","BudgetType":"COST"}' \
    --notifications-with-subscribers "[
      {\"Notification\":{\"NotificationType\":\"ACTUAL\",\"ComparisonOperator\":\"GREATER_THAN\",\"Threshold\":80,\"ThresholdType\":\"PERCENTAGE\"},
       \"Subscribers\":[{\"SubscriptionType\":\"EMAIL\",\"Address\":\"$EMAIL\"}]},
      {\"Notification\":{\"NotificationType\":\"FORECASTED\",\"ComparisonOperator\":\"GREATER_THAN\",\"Threshold\":100,\"ThresholdType\":\"PERCENTAGE\"},
       \"Subscribers\":[{\"SubscriptionType\":\"EMAIL\",\"Address\":\"$EMAIL\"}]}]"
  echo "Created budget StudentSync-5USD (alerts to $EMAIL)"
fi

echo "Waiting for IAM to propagate..."; sleep 15

# AWS caps role-chained sessions (caller is already an assumed role) at one hour.
DURATION=43200; [[ "$CALLER" == *":assumed-role/"* ]] && DURATION=3600
assume() { aws sts assume-role --role-arn "$ROLE_ARN" --role-session-name devin-studentsync \
  --duration-seconds "$DURATION" --query Credentials --output json; }

if [[ "$CALLER" == *":root" ]]; then
  # The root user cannot assume roles, so use a throwaway IAM user that may only
  # assume this role, then delete its access key right away.
  aws iam get-user --user-name "$HOP_USER" >/dev/null 2>&1 || aws iam create-user --user-name "$HOP_USER" >/dev/null
  aws iam put-user-policy --user-name "$HOP_USER" --policy-name AssumeStudentSyncDeployRole \
    --policy-document "{\"Version\":\"2012-10-17\",\"Statement\":[{\"Effect\":\"Allow\",\"Action\":\"sts:AssumeRole\",\"Resource\":\"$ROLE_ARN\"}]}"
  read -r KEY_ID KEY_SECRET < <(aws iam create-access-key --user-name "$HOP_USER" \
    --query 'AccessKey.[AccessKeyId,SecretAccessKey]' --output text)
  sleep 10
  CREDS=$(AWS_ACCESS_KEY_ID="$KEY_ID" AWS_SECRET_ACCESS_KEY="$KEY_SECRET" AWS_SESSION_TOKEN= assume)
  aws iam delete-access-key --user-name "$HOP_USER" --access-key-id "$KEY_ID"
else
  CREDS=$(assume)
fi

echo
echo "Temporary credentials (valid 12 hours). Paste each into Devin's secret prompts:"
echo "$CREDS" | python3 -c 'import sys,json; c=json.load(sys.stdin); print("AWS_ACCESS_KEY_ID     =", c["AccessKeyId"]); print("AWS_SECRET_ACCESS_KEY =", c["SecretAccessKey"]); print("AWS_SESSION_TOKEN     =", c["SessionToken"]); print("Expires               =", c["Expiration"])'
echo "AWS_REGION            = ${AWS_REGION:-us-east-2}"
