const { Router } = require('express')
const rout = Router()
const service = require('../tool/helper')

//const { format } = require('date-fns');
//const xmlbuilder = require('xmlbuilder');
//const parseString = require('xml2js').parseString;
const nodemailer = require('nodemailer');
//const { chromium } = require('playwright');
//const PDFDocument = require('pdfkit');
//const fs = require('fs').promises;
const fs = require("fs/promises");
const path = require('path');

const rutaCarpeta = "C:\\reportes_cpc";


rout.get('/cpc/hola', async(req,res) =>{

    res.status(200).json({
      status: 200,
      message: "Datos correctos desde cpc!"
    });

})

rout.get('/cpc/sendMail', async(req,res) =>{

    //try {
    const { fecha,currentuser } = req.body;

    if ((!fecha || fecha.trim() === '') || (!currentuser || currentuser.trim() === '')) {
      return res.status(200).json({
        status: 100,
        message: "Todas las propiedades son obligatorias."
      });
    }

    const listDetail = await helper.getDetail(fecha);

    const documents = [...new Set(listDetail.map(item => item.trninvnum))]; //lista de documentos a recorrer
    const codStores = [...new Set(listDetail.map(item => item.cod_store))];  // Lista de tiendas

    const recipientList = await helper.getRecipient(codStores); //Lista de Destinatarios


    for(let y=0; y<documents.length; y++){
        const document = documents[y]

        const detail = listDetail.filter(item => item.trninvnum === document);

        const recipientDocument = recipientList.filter(item => item.cod_store === detail[0].cod_store);

        const htmlContent = await helper.htmlGenerate(detail,currentuser)

        const bufer = await helper.generatePdf(htmlContent)

        await helper.sendMail(recipientDocument[0].email, 'Reporte de despacho', 'Buen dia, se adjunta reporte de despacho.',bufer,document);

        await new Promise(resolve => setTimeout(resolve, 3000)); //pausa de 3 segundos
    }

    //console.log(JSON.stringify(recipientList));

    res.status(200).json({
      status: 200,
      message: "Correo preparado correctamente"
    });

  /*} catch (err) {
    console.error('No se pudo enviar el correo:', err.message);
    res.status(200).json({
      status: 100,
      message: "Error interno al procesar la solicitud"
    });
  }*/

})

rout.post('/cpc/sendmailreceptionencabezado', async(req,res) =>{

  const { order,documento,tipo,consolidado } = req.body;

  console.log("*********************************")
  console.log(req.body)
    console.log("*********************************")


  await service.insertOlg('WS_CORREO', null, req.body);

  if ((!order || order.trim() === '') || (!documento || documento.trim() === '') || (!tipo || tipo.trim() === '')|| (!consolidado || consolidado.trim() === '')) {
    return res.status(200).json({
      status: 100,
      message: "Todas las propiedades son obligatorias."
    });
  }

  await sendMailEncaezado(order,documento,tipo,consolidado)

  res.status(200).json({
    "status":200,
    "message":"correo enviado!"
  })

})


async function sendMailEncaezado(order,documento,tipo,consolidado) {

  const bufer = await generatedHtmlEncabezado(order,documento,tipo)

  let provider = null

  let titulo = null

  console.log("tipo: "+tipo)

  const tipoNum = Number(tipo);
  const consolidate = Number(consolidado);
  let correosFunc = '';
  let correosProveedor = '';


  if(tipoNum === 1){//1 otro
    provider = await service.getMeilProviderOrd(order)
    titulo = 'OC'
    console.log("tipo: OC"+tipo)
  }else if(tipoNum === 2){// recepcion
    provider = await service.getMeilProvider(order,documento)
    titulo = 'Ingreso'
    console.log("tipo: Ingreso"+tipo)

  }else{// despacho 
    provider = await service.getMeilProviderDispatch(documento)
    titulo = 'Despacho'
                  console.log("tipo: Despacho"+tipo)

  }


  if(provider && provider.email != null){
    correosProveedor = validarCorreos(provider.email) ? ';' + provider.email : '';
  }

    //correosFunc = 'operador_sistema_cpc@gta.com.gt;hgonzalez@gta.com.gt;enavarro@gta.com.gt;LFHERNANDEZ@gta.com.gt'+correosProveedor
    correosFunc = 'operador_sistema_cpc@gta.com.gt;hgonzalez@gta.com.gt;enavarro@gta.com.gt'

    

  if (!validarCorreos(correosFunc)){

    correosFunc = 'hgonzalez@gta.com.gt;enavarro@gta.com.gt'

  }

  const saludo = obtenerSaludo();


  await sendMailGta(correosFunc, titulo+' CPC '+provider.nombre_proveedor, saludo+', se adjunta documento de '+provider.nombre_proveedor+'.',bufer,order,null);

  //const { fullPath } = await guardarPdfEnRed(bufer, {rutaCarpeta,nombreArchivo: provider.nombre_proveedor+'.pdf', });
  let nombreConsolidado = ''
  if (consolidate === 0){
    nombreConsolidado = 'MANUAL'
  }else{
    nombreConsolidado = consolidate
  }
  const carpeta = nombreConsolidado+'_'+titulo

  const { fullPath } = await guardarPdfEnRed(bufer, {
    rutaCarpeta,
    nombreCarpeta: carpeta,
    nombreArchivo: provider.nombre_proveedor + '.pdf'
  });

}

function obtenerSaludo() {
  const hora = new Date().getHours();

  if (hora >= 5 && hora < 12) {
    return 'Buen día';
  } else if (hora >= 12 && hora < 18) {
    return 'Buena tarde';
  } else {
    return 'Buena noche';
  }
}

async function generatedHtmlEncabezado(order, documento,tipo) {
  let list = null
  let modulo = null
  let fecha_entrega = null

    const tipoNumv = Number(tipo);

  if(tipoNumv === 1){//1 otro
    modulo = 41
    list = await service.getDetailOrderSupplier(order, documento);
    fecha_entrega =  await service.getDate(order);
  }else if(tipoNumv === 2){// recepcion
    modulo = 42
    list = await service.getDetailRecepSupplier(order, documento);
  }else{// despacho
    modulo = 43
    list = await service.getDetailDistpach(documento);
  }

  let parameterJson = await service.getParametros(modulo)

  //console.log(list)

  const hoy = new Date();
  const dia = String(hoy.getDate()).padStart(2, '0');
  const mes = String(hoy.getMonth() + 1).padStart(2, '0');
  const año = hoy.getFullYear();
  const fechaFormateada = `${dia}/${mes}/${año}`;

  const PDFDocument = require('pdfkit');
  const doc = new PDFDocument({ margin: 30, size: 'A4' });
  const buffers = [];
  doc.on('data', buffers.push.bind(buffers));

  const pdfBufferPromise = new Promise(resolve => {
    doc.on('end', () => {
      const pdfData = Buffer.concat(buffers);
      resolve(pdfData);
    });
  });

  // Variables acumuladoras
  let total_producto = 0;
  let total_costo = 0;
  let total_cajas = 0;
  const filasPorPagina = 24;
  const colX = [40, 100, 250, 300, 360, 430, 500, 560];

  // --- Guarda número de páginas ---
  const pageNumbers = [];

  function drawPageNumber() {
    const currentPage = doc.bufferedPageRange().start + doc.bufferedPageRange().count;
    pageNumbers.push(doc.page);
  }

  function drawFullHeader(proveedor, serie, factura, bandera, parametros) {
    const startY = doc.y;
    const midX = 300;
    const rightLimit = 560;

    doc.lineWidth(1);
    doc.rect(midX - 100, startY, 200, 18).stroke();
    doc.fontSize(11).font('Helvetica-Bold').text('Documento no válido como factura', 40, startY + 3, { align: 'center' });

    const dividerYStart = startY + 18;
    const dividerYEnd = dividerYStart + 90;
    doc.moveTo(midX, dividerYStart).lineTo(midX, dividerYEnd).stroke();

    const leftStartY = dividerYStart + 5;
    doc.fontSize(9).font('Helvetica-Bold');
    doc.text(parametros?.nombre_centro ?? null, 45, leftStartY);
    doc.font('Helvetica');
    doc.text('Domicilio Legal', 45);
    doc.font('Helvetica-Bold');
    doc.text(parametros?.direccion ?? null, 45);
    doc.text(parametros?.codigo_postal ?? null, 45);

    const rightStartY = dividerYStart + 5;
    doc.fontSize(9).font('Helvetica-Bold');
    doc.text(parametros?.tipo ?? null, midX + 20, rightStartY);
    doc.moveDown(0.3);
    doc.text(`${parametros?.orden ?? null} ${order}`, midX + 20);
    doc.font('Helvetica');
    if(tipoNumv === 1){
      doc.text(`Fecha Entrega: ${fecha_entrega}`, midX + 20);
    }else{
      doc.text(`Fecha: ${fechaFormateada}`, midX + 20);
    }
    doc.text(`Documento: ${serie?? ''} - ${factura?? ''}`, midX + 20);
    doc.text(proveedor, midX + 20);

    const bottomY = dividerYEnd + 5;
    doc.moveTo(40, bottomY).lineTo(rightLimit, bottomY).stroke();
    doc.y = bottomY + 5;

    if (bandera) {
      drawTableHeader();
    }
  }

  function drawTableHeader() {
    const startY = doc.y;
    doc.lineWidth(0.5);
    doc.rect(40, startY, 520, 18).fillAndStroke('#f2f2f2', 'black');

    doc.fontSize(9).font('Helvetica-Bold').fillColor('black');
    const headerY = startY + 4;

    doc.text('Código', 45, headerY);
    doc.text('Producto', 105, headerY);
    doc.text('UxC', 255, headerY);
    doc.text('Bultos', 310, headerY);
    doc.text('Unidades', 365, headerY);
    doc.text('Costo U', 435, headerY);
    doc.text('Costo Total', 505, headerY);

    colX.forEach(x => {
      doc.moveTo(x, startY).lineTo(x, startY + 18).stroke();
    });

    doc.moveTo(40, startY + 18).lineTo(560, startY + 18).stroke();
    doc.y = startY + 22;
  }

  if (list.length > 0) {
    drawFullHeader(list[0].proveedor, list[0].serie, list[0].factura, true,parameterJson);
  }

  let contador = 0;
  let v_proveedor = '';
  let v_serie = '';
  let v_factura = '';

  for (let i = 0; i < list.length; i++) {
    contador++;
    total_producto += list[i].pdcnt;
    total_cajas += list[i].pdpun;
    total_costo += list[i].costo_total;
    v_proveedor = list[i].proveedor;
    v_serie = list[i].serie;
    v_factura = list[i].factura;

    const v_costo_total = new Intl.NumberFormat('es-GT', {
      style: 'currency',
      currency: 'GTQ',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(list[i].costo_total);

    if (i !== 0 && i % filasPorPagina === 0) {
      contador = 0
      drawPageNumber();
      doc.addPage();
      drawFullHeader(list[i].proveedor, list[i].serie, list[i].factura, true,parameterJson);
    }

    const startY = doc.y;
    const textHeight = doc.heightOfString(list[i].pdeds, { width: 140 });
    const rowHeight = Math.max(15, textHeight + 5);

    doc.lineWidth(0.3).strokeColor('#888');
    doc.rect(40, startY, 520, rowHeight).stroke();
    colX.forEach(x => {
      doc.moveTo(x, startY).lineTo(x, startY + rowHeight).stroke();
    });

    doc.fontSize(8).font('Helvetica').fillColor('black');
    doc.text(list[i].pdprd, 45, startY + 3);
    doc.text(list[i].pdeds, 105, startY + 3, { width: 140 });
    doc.text(list[i].pdmedp, 255, startY + 3);
    doc.text(list[i].pdpun.toString(), 310, startY + 3);
    doc.text(list[i].pdcnt.toString(), 365, startY + 3);
    doc.text(list[i].costo, 435, startY + 3, { width: 60, align: 'right' });
    doc.text(v_costo_total, 505, startY + 3, { width: 55, align: 'right' });

    doc.y = startY + rowHeight;
  }

  if (contador > 16) {
    drawPageNumber();
    doc.addPage();
    drawFullHeader(v_proveedor, v_serie, v_factura, false,parameterJson);
  }

  const V_total_costo = new Intl.NumberFormat('es-GT', {
    style: 'currency',
    currency: 'GTQ',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(total_costo);

  doc.x = 40;
  doc.moveDown(2);

  doc.fontSize(11).font('Helvetica-Bold').text('TOTALES', 40, doc.y, { align: 'center', width: 520 });
  doc.moveDown(0.5);

  doc.fontSize(10).font('Helvetica').fillColor('black');
  doc.text(`TOTAL UNIDADES: ${total_producto}`, 40);
  doc.text(`TOTAL BULTOS: ${total_cajas}`, 40);
  doc.text(`TOTAL INGRESO: ${V_total_costo}`, 40);
  doc.moveDown(1);
  doc.text('OBSERVACIONES: ____________________________', 40);
  doc.text('OPERADOR: f: _______________________________', 40);

  drawPageNumber();
  doc.end();

  const pdfBuffer = await pdfBufferPromise;

  // === Añadimos número de páginas después de generar ===
  const totalPages = pageNumbers.length;
  const PDFLib = require('pdf-lib');
  const pdfDoc = await PDFLib.PDFDocument.load(pdfBuffer);
  const pages = pdfDoc.getPages();

  for (let i = 0; i < pages.length; i++) {
    const { width, height } = pages[i].getSize();
    pages[i].drawText(`${i + 1}/${totalPages}`, {
      x: width - 70,
      y: 25,
      size: 9,
      font: await pdfDoc.embedFont(PDFLib.StandardFonts.Helvetica),
    });
  }

  const finalPdf = await pdfDoc.save();
  return Buffer.from(finalPdf);
}

function validarCorreos(texto) {
  if (!texto || typeof texto !== 'string') {
    return false; // null, undefined o no es texto
  }

  // Expresión regular para validar cada correo
  const regexCorreo = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  // Separar por ';' y limpiar espacios
  const lista = texto.split(';').map(c => c.trim()).filter(c => c.length > 0);

  if (lista.length === 0) {
    return false; // no había correos válidos
  }

  // Validar todos los correos
  for (const correo of lista) {
    if (!regexCorreo.test(correo)) {
      return false; // uno no cumple el formato
    }
  }

  return true; // todos los correos son válidos
}

async function sendMailGta(to, subject, body, pdfBuffer, document, csvBuffer) {
  try {

    const attachments = [];

    if (pdfBuffer) {
      attachments.push({
        filename: `${document}.pdf`,
        content: pdfBuffer,
        contentType: 'application/pdf'
      });
    }

    if (csvBuffer) {
      attachments.push({
        filename: `Reporte_${document}.txt`,
        content: txtBuffer,
        contentType: 'text/plain'
      });
    }

    const info = await transporter.sendMail({
      from: '"GTA Notificaciones" <noreply@gta.com.gt>',
      to,
      subject,
      text: body,
      attachments
    });

  } catch (error) {
    console.error(' Error al enviar el correo:', error);
  }
}

const transporter = nodemailer.createTransport({
  host:'10.1.0.3',
  port: 25,
  secure: false, // puerto 25 no usa SSL
  auth: {
    user: 'noreply@gta.com.gt',
    pass: '_Hq$.5@gta@=D',
  },
  tls: {
    rejectUnauthorized: false // si tu servidor tiene problemas con el certificado
  }
});


async function guardarPdfEnRed(pdfBuffer, { rutaCarpeta, nombreCarpeta, nombreArchivo }) {
  if (!Buffer.isBuffer(pdfBuffer)) {
    throw new Error("pdfBuffer debe ser un Buffer");
  }

  if (!rutaCarpeta || typeof rutaCarpeta !== "string") {
    throw new Error("rutaCarpeta es requerida y debe ser string");
  }

  if (!nombreCarpeta || typeof nombreCarpeta !== "string") {
    throw new Error("nombreCarpeta es requerida y debe ser string");
  }

  const safeFolderName = nombreCarpeta.trim();

  if (!safeFolderName) {
    throw new Error("nombreCarpeta no puede ir vacío");
  }

  const safeName =
    (nombreArchivo && nombreArchivo.trim()) ||
    `comprobante_${Date.now()}.pdf`;

  const fileName = safeName.toLowerCase().endsWith(".pdf")
    ? safeName
    : `${safeName}.pdf`;

  const carpetaDestino = path.join(rutaCarpeta, safeFolderName);
  const fullPath = path.join(carpetaDestino, fileName);

  console.log('carpetaDestino:', carpetaDestino);
  console.log('fullPath:', fullPath);

  try {
    await fs.mkdir(carpetaDestino, { recursive: true });
    console.log('Carpeta creada/verificada correctamente');

    await fs.rm(fullPath, { force: true });
    console.log('Archivo anterior eliminado si existía');

    await fs.writeFile(fullPath, pdfBuffer, { flag: 'w' });
    console.log('PDF guardado/reemplazado correctamente:', fullPath);

    return {
      buffer: pdfBuffer,
      fullPath,
      carpetaDestino
    };

  } catch (err) {
    console.error('Error al guardar/reemplazar PDF');
    console.error('Ruta:', fullPath);
    console.error('Código:', err.code);
    console.error('Mensaje:', err.message);

    if (err.code === 'EPERM') {
      console.error('El archivo puede estar abierto, bloqueado, en solo lectura o sin permisos.');
    }

    throw err;
  }
}


module.exports = rout