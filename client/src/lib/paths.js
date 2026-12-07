// Query-style addresses so static hosting can serve them on reload (no rewrite rules on Amplify Gen 3).
export const taskPath = (id) => `/tasks/details?id=${encodeURIComponent(id)}`;
export const editPath = (kind, id) => `/edit?kind=${encodeURIComponent(kind)}&id=${encodeURIComponent(id)}`;
