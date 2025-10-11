
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const studentsRoute = require('./routes/routes');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static('public'));
app.use('/api/students', studentsRoute);

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
