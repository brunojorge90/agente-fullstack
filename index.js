// index.js
import { createServer } from './src/interfaces/api/server.js';

const PORT = process.env.PORT || 3000;
const app = createServer();

app.listen(PORT, () => {
  console.log(`Agente Fullstack running on http://localhost:${PORT}`);
});
