// Query-style addresses so static hosting can serve them on reload (no rewrite rules on Amplify Gen 3).
export const editPath = (kind, id) => `/edit?kind=${encodeURIComponent(kind)}&id=${encodeURIComponent(id)}`;
