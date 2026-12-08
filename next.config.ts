import withSerwistInit from "@serwist/next";

const withSerwist = withSerwistInit({
  swSrc: "src/app/sw.ts",
  swDest: "public/sw.js",
  disable: process.env.NODE_ENV === "development",
});

export default withSerwist({
  async redirects() {
    return [
      {
        source: "/home",
        destination: "/shelf",
        permanent: false,
      },
      {
        source: "/stats",
        destination: "/chronicle",
        permanent: false,
      },
      {
        source: "/history",
        destination: "/chronicle",
        permanent: false,
      },
    ];
  },
});
