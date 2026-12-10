import { createRoot } from 'react-dom/client';
import { AuthProvider } from 'react-oidc-context';
import App from './App.tsx';
import { getRuntimeEnv } from './env.ts';
import './index.css';

const cognitoAuthConfig = {
  authority: getRuntimeEnv('VITE_COGNITO_AUTHORITY'),
  client_id: getRuntimeEnv('VITE_COGNITO_CLIENT_ID'),
  redirect_uri: getRuntimeEnv('VITE_COGNITO_REDIRECT_URI') || window.location.origin,
  response_type: "code",
  scope: "openid phone email",
  onSigninCallback: () => {
    window.history.replaceState(
      {},
      document.title,
      window.location.pathname
    );
  }
};

createRoot(document.getElementById('root')!).render(
  <AuthProvider {...cognitoAuthConfig}>
    <App />
  </AuthProvider>
);
