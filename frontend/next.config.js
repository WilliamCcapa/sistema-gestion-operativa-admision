/** @type {import('next').NextConfig} */
// El navegador llama a /api/... y Next lo reenvía al backend NestJS.
// Así la cookie de sesión queda en el mismo origen (sin problemas de CORS).
const API_URL = process.env.API_URL || 'http://localhost:4000';

module.exports = {
  reactStrictMode: true,
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${API_URL}/:path*` }];
  },
};
