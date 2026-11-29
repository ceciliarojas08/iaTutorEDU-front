// Entorno de desarrollo local.
// SPA = cliente público: solo domain, clientId y audience. NUNCA incluir client_secret.
export const environment = {
  production: false,
  apiBaseUrl: 'http://localhost:8080/api/v1',
  agenteBaseUrl: 'http://localhost:8000/api/v1/ia',
  auth0: {
    domain: 'dev-6uiton058obgdwka.us.auth0.com',
    clientId: 'l8dmhnf8pxR6EMA3eJIuXF9KGMV3CRmm',
    audience: 'https://api.iatutoredu.com',
    rolesClaim: 'https://api.iatutoredu.com/roles',
  },
};
