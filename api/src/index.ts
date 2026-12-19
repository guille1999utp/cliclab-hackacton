import { createApp } from "./app.js";
import { config } from "./config.js";
import { startJobs } from "./jobs/index.js";
import { startWhatsappListeners } from "./whatsapp/listeners.js";

createApp().listen(config.PORT, () => {
  console.log(`[api] escuchando en http://localhost:${config.PORT}`);
  startWhatsappListeners();
  startJobs();
});
