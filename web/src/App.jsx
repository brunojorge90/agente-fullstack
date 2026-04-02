import React from 'react';
import Chat from './components/Chat.jsx';

const styles = {
  app: { fontFamily: 'system-ui, sans-serif', maxWidth: '800px', margin: '0 auto', padding: '20px' },
  title: { fontSize: '1.5rem', fontWeight: 'bold', marginBottom: '20px' },
};

export default function App() {
  return (
    <div style={styles.app}>
      <div style={styles.title}>Agente Fullstack</div>
      <Chat baseUrl={import.meta.env.VITE_API_URL || 'http://localhost:3000'} />
    </div>
  );
}
