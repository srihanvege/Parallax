import { defineConfig } from 'vite';
export default defineConfig({
  worker:{format:'es'},
  // Prebundle the worker dependency before a live test can start; late optimization reloads the page.
  optimizeDeps:{include:['@mediapipe/tasks-vision','@huggingface/transformers']},
});
