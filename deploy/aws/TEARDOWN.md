# Removing the StudentSync AWS resources

Run these in **AWS CloudShell, region us-east-2**, signed in as the account owner (not the deploy role). Do them in order. Supabase is not affected.

```bash
export AWS_REGION=us-east-2 AWS_PAGER=""
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)

# 1. API: empty the Serverless deployment bucket, then delete the stack
#    (removes the Lambda, HTTP API, its log group and the bucket).
B=$(aws cloudformation describe-stack-resource --stack-name studentsync-api-prod \
  --logical-resource-id ServerlessDeploymentBucket \
  --query StackResourceDetail.PhysicalResourceId --output text)
aws s3 rm "s3://$B" --recursive
aws cloudformation delete-stack --stack-name studentsync-api-prod
aws cloudformation wait stack-delete-complete --stack-name studentsync-api-prod

# 2. Frontend: delete the Amplify Gen 3 app (environments and deployments go with it).
aws amplifygen3 app delete --app studentsync --yes
aws logs describe-log-groups --log-group-name-prefix /aws/amplifygen3/studentsync/ \
  --query 'logGroups[].logGroupName' --output text | tr '\t' '\n' | grep . |
  xargs -r -n1 aws logs delete-log-group --log-group-name

# 3. Secrets in SSM Parameter Store.
for p in SUPABASE_URL CLIENT_ORIGIN SUPABASE_SERVICE_ROLE_KEY SUPABASE_ANON_KEY API_KEY; do
  aws ssm delete-parameter --name "/studentsync/prod/$p"
done

# 4. IAM roles, policy and (if setup-deployer.sh created it) the helper user.
aws iam detach-role-policy --role-name StudentSyncDeployRole \
  --policy-arn "arn:aws:iam::$ACCOUNT:policy/StudentSyncDeployPolicy"
aws iam delete-role --role-name StudentSyncDeployRole
aws iam delete-role-policy --role-name studentsync-api-lambda-role --policy-name StudentSyncLambdaLogs
aws iam delete-role --role-name studentsync-api-lambda-role
aws iam delete-user-policy --user-name studentsync-deploy-hop --policy-name AssumeStudentSyncDeployRole 2>/dev/null &&
  aws iam delete-user --user-name studentsync-deploy-hop
aws iam list-policy-versions --policy-arn "arn:aws:iam::$ACCOUNT:policy/StudentSyncDeployPolicy" \
  --query 'Versions[?!IsDefaultVersion].VersionId' --output text | tr '\t' '\n' | grep . |
  xargs -r -n1 aws iam delete-policy-version --policy-arn "arn:aws:iam::$ACCOUNT:policy/StudentSyncDeployPolicy" --version-id
aws iam delete-policy --policy-arn "arn:aws:iam::$ACCOUNT:policy/StudentSyncDeployPolicy"
```

If a step reports that a resource doesn't exist (for example a role you created with a different name), skip it.

## Check that nothing is left

```bash
aws cloudformation list-stacks --query "StackSummaries[?starts_with(StackName,'studentsync') && StackStatus!='DELETE_COMPLETE'].StackName"
aws s3api list-buckets --query "Buckets[?starts_with(Name,'studentsync-api-prod-')].Name"
aws lambda list-functions --query "Functions[?starts_with(FunctionName,'studentsync')].FunctionName"
aws apigatewayv2 get-apis --query "Items[?contains(Name,'studentsync')].Name"
aws ssm get-parameters-by-path --path /studentsync --recursive --query "Parameters[].Name"
aws logs describe-log-groups --log-group-name-prefix /aws/lambda/studentsync --query "logGroups[].logGroupName"
```

Each command should print `[]`. Delete any leftover `studentsync-api-prod-serverlessdeploymentbucket-*` S3 bucket in us-east-2 (empty it first with `aws s3 rm s3://<name> --recursive`, then `aws s3 rb s3://<name>`).

## Optional

- **Budget:** keep `StudentSync-Zero-Spend-Budget` for a month to confirm the bill stays at $0.00, then delete it under Billing → Budgets. Budgets are free.
- **GitHub:** revoke the AWS Amplify app's access under GitHub → Settings → Applications if you no longer use Amplify.
