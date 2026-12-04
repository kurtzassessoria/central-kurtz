export default {
  reactStrictMode: true,
  async redirects() { return [{ source: '/receita', destination: '/financeiro', permanent: true }]; },
};
