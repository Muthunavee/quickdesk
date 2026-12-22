const { createProxyMiddleware } = require("http-proxy-middleware");

module.exports = function (app) {
  app.use(
    "/api",
    createProxyMiddleware({
      target: "https://quickdesk-951657247.development.catalystserverless.com",
      changeOrigin: true,
      secure: true,

      // Express removes /api before forwarding the request.
      pathRewrite: (path) => {
        return `/server/quickdesk-function${path}`;
      },

      onProxyReq: (proxyReq, req) => {
        console.log("QuickDesk Proxy:", req.method, req.originalUrl);
        console.log("Forwarding to:", proxyReq.path);
      },

      onError: (error) => {
        console.error("QuickDesk Proxy Error:", error.message);
      }
    })
  );
};