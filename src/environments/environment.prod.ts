// Entorno de producción (AWS: CloudFront + API Gateway).
// Reemplazar los placeholders durante el despliegue. NUNCA incluir client_secret.
export const environment = {
  production: true,
  apiBaseUrl: 'https://<API_GATEWAY_DOMAIN>/api/v1',
  agenteBaseUrl: 'https://<API_GATEWAY_DOMAIN>/api/v1/ia',
  auth0: {
    domain: '<AUTH0_PROD_DOMAIN>',
    clientId: '<AUTH0_PROD_CLIENT_ID>',
    audience: '<AUTH0_PROD_API_AUDIENCE>',
    rolesClaim: 'https://api.iatutoredu.com/roles',
  },
};
