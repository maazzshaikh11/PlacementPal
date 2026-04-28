import express from 'express';

const app = express();
app.use(express.json());

// Test endpoint
app.post('/api/send-emails', (req, res) => {
  console.log('🚀 Request received:', req.body);
  res.json({ 
    message: 'Test endpoint working!', 
    received: req.body 
  });
});

app.listen(3001, () => {
  console.log('🚀 Test server running on port 3001');
});
