export default defineNuxtConfig({
  ssr: false,
  modules: ["@pinia/nuxt"],
  css: ["~/assets/main.css"],
  devtools: { enabled: false },
  app: {
    head: {
      title: "ForestShield | Community monitoring",
      meta: [
        { name: "viewport", content: "width=device-width, initial-scale=1" },
      ],
    },
  },
  runtimeConfig: {
    public: {
      screeningAvailable: true,
      pilotArea: "Butuan City",
      pilotLatitude: 8.9475,
      pilotLongitude: 125.5408,
    },
  },
});
