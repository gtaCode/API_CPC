const express = require('express');
const morgan = require('morgan');
const bodyParser = require('body-parser');


const app = express();

//setings

app.set('port', process.env.PORT || 3004);
app.set('json spaces', 2);

//middlewares
app.use(morgan('dev'));
app.use(express.urlencoded({extended: false}));
app.use(express.json());

app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*'); // Permitir solicitudes desde cualquier origen
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    next();
  });

//routes 

app.use(require('./route/routes_public'));


//Listener
app.listen(app.get('port'),() => {
    console.log(`Server on port ${app.get('port')}`);
});