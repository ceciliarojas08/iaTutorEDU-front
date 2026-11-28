// Entorno de desarrollo local.
// SPA = cliente público: solo domain, clientId y audience. NUNCA incluir client_secret.
export const environment = {
  production: false,
  apiBaseUrl: 'http://localhost:8080/api/v1',
  auth0: {
    domain: 'dev-6uiton058obgdwka.us.auth0.com',
    clientId: '<TU_CLIENT_ID>',
    audience: '<TU_API_AUDIENCE>',
    rolesClaim: 'https://api.iatutoredu.com/roles',
  },
};
