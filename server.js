const express = require('express');
const axios = require('axios');
const cors = require('cors');
const multer = require('multer');
const xlsx = require('xlsx');

const app = express();
app.use(cors());
app.use(express.json());

const upload = multer({ dest: 'uploads/' });

// 🔐 TOKEN
async function obtenerToken() {
  try {
    const response = await axios.post('https://api.deskdata.com.br/auth', {
      username: 'contato@aevimports.com.br',
      password: 'Aev@1234',
      expires_in: 1
    });

    return response.data.data.access_token;
  } catch (error) {
    console.log('Error token:', error.response?.data || error.message);
    return null;
  }
}

// 📊 CONSULTA
app.post('/upload', upload.single('file'), async (req, res) => {

  const workbook = xlsx.readFile(req.file.path);
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const data = xlsx.utils.sheet_to_json(sheet);

  const token = await obtenerToken();

  if (!token) {
    return res.status(500).json({ error: 'Error token' });
  }

  let resultados = [];

  for (let item of data) {
    try {
      const cpf = (item.CPF || Object.values(item)[0])
        .toString()
        .replace(/\D/g, '');

      const response = await axios.post(
        'https://api.deskdata.com.br/queries',
        {
          type: "persons",
          key_type: "cpf",
          key_value: cpf,
          datasets: ["basic", "phones"]
        },
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      const apiData = response.data.data;

      const phoneObj =
        apiData?.phones?.items?.find(t => t.is_main) ||
        apiData?.phones?.items?.[0];

      const telefono = phoneObj
        ? `${phoneObj.country_code || '55'}${phoneObj.area_code}${phoneObj.number}`
        : 'No encontrado';

      const nombre =
  	apiData?.basic?.name?.full_name || 'No encontrado';

      resultados.push({
        CPF: cpf,
        Nombre: nombre,
        Telefono: telefono
      });

      await new Promise(r => setTimeout(r, 800));

    } catch (error) {
      console.log('ERROR:', error.response?.data || error.message);

      resultados.push({
        CPF: item.CPF || 'Error',
        Nombre: 'Error',
        Telefono: 'Error'
      });
    }
  }

  res.json(resultados);
});

// 🚀 SERVIDOR
app.listen(3000, () => {
  console.log('Servidor en http://localhost:3000');
});