const nodemailer = require('nodemailer');
const BD = require('../database/database')
const puppeteer = require('puppeteer');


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

/*async function sendMail(to, subject, body) {
  try {
    const info = await transporter.sendMail({
      from: '"GTA Notificaciones" <noreply@gta.com.gt>',
      to,
      subject,
      html: body, // usa html. Si prefieres texto plano, cambia a "text: body"
    });

    console.log('Correo enviado:', info.messageId);
  } catch (error) {
    console.error('Error al enviar el correo:', error);
    throw error;
  }
}*/

async function sendMail(to, subject, body,pdfBuffer,document) {
  try {

    const info = await transporter.sendMail({
      from: '"GTA Notificaciones" <noreply@gta.com.gt>',
      to,
      subject,
      text: body, // puede ir también el texto visible en el correo
      attachments: [
        {
          filename: 'Despacho_'+document+'.pdf',
          content: pdfBuffer,
          contentType: 'application/pdf'
        }
      ]
    });

    console.log('Correo enviado:', info.messageId);
  } catch (error) {
    console.error('Error al enviar el correo:', error);
    throw error;
  }
}


async function getDetail(fecha){
  let arrDetail = await BD.Open(`SELECT 
                                  ABS(TRNINVCNT) AS TRNINVCNTMED,
                                      TRNINVNUM, 
                                      TRNINVPRD, 
                                      A.PRODUCT PRODUCTO, 
                                      ROUND((ABS(TRNINVFOB))/ABS(TRNINVCNTMED),6) AS TRNINVCUQ, 
                                      ROUND(ABS(TRNINVFOB),6) AS TRNINVCTS ,
                                      TRNINVORD,
                                      TO_NUMBER(A.COD_STORE) AS COD_STORE,
                                      U.DESMED AS V_UXCDESC,
                                      A.COD_ORDER_FYV,
                                      TD.TDADESC,
                                      TO_CHAR (ROUND((ABS(TRNINVFOB))/ABS(TRNINVCNTMED),6), 'FML999G999G999G999G990D00')  AS TRNINVCUQ_Q, 
                                      TO_CHAR (ROUND(ABS(TRNINVFOB),6), 'FML999G999G999G999G990D00')   AS TRNINVCTS_q,
                                      A.QUANTITY
                                  FROM TBL_ORDER A
                                  INNER JOIN TRNINVTAB T ON (T.TRNINVORD = A.COD_ORDER AND T.TRNINVPRD = A.COD_PROD)
                                  INNER JOIN ACCEDE_TBL_CORREOS_TIENDA C ON (C.COD_STORE = A.COD_STORE)
                                  LEFT JOIN GTAPRDUNIMED G ON (G.GPDIDALTERNO = T.TRNINVPRD AND G.gpdidbodega = 90528)
                                  LEFT JOIN UNIMED U ON (U.CODMED = G.GPDUNIMED)
                                  LEFT JOIN TIENDAS TD ON (TD.TDATDA = TO_NUMBER(A.COD_STORE))
                                  WHERE A.STATUS IN ('D')
                                  AND ORDER_STORE_AT = :0
                                  AND A.COD_STORE != 905
                                  AND T.TRNINVTIP = 12 
                                  ORDER BY TRNINVNUM ASC`, [fecha], false,cnscpc);

  ordDetail = [];

  arrDetail.rows.map(p => {

      let Schema = {
          "trninvcntmed": p[0],
          "trninvnum": p[1],
          "trninvprd": p[2],
          "product": p[3],
          "trninvcuq": p[4],
          "trninvcts": p[5],
          "trninvord": p[6],
          "cod_store": p[7],
          "v_uxcdesc": p[8],
          "cod_order_fyv": p[9],
          "tdadesc": p[10],
          "trninvcuq_q": p[11],
          "trninvcts_q": p[12],
          "quantity": p[13]
      }

      ordDetail.push(Schema)
  })

  return ordDetail

}

async function getRecipient(list){

  const placeholders = list.map((_, i) => `:${i + 1}`).join(', ');

  let arrDetail = await BD.Open(`SELECT 
                                  TO_NUMBER(COD_STORE) AS COD_STORE,
                                  LISTAGG(EMAIL, ';') WITHIN GROUP (ORDER BY EMAIL) AS EMAILS
                                FROM 
                                  ACCEDE_TBL_CORREOS_TIENDA
                                    WHERE COD_STORE IN (${placeholders})
                                GROUP BY 
                                  COD_STORE`, list, false,cnscpc);

  recipients = [];

  arrDetail.rows.map(p => {

      let Schema = {
          "cod_store": p[0],
          "email": p[1]
      }

      recipients.push(Schema)
  })

  return recipients

}

async function htmlGenerate(list,currentuser) {
  let htmlContent = ``

  const hoy = new Date();

  const dia = String(hoy.getDate()).padStart(2, '0');
  const mes = String(hoy.getMonth() + 1).padStart(2, '0'); 
  const año = hoy.getFullYear();

  const fechaFormateada = `${dia}/${mes}/${año}`;

  let productsTotal = 0
  let totalOrder = 0

  for (let i = 0; i < list.length; i++) {
    const item = list[i]

    const quantity = (item.quantity === 0) ? null : item.quantity;
    let fillrate = (( item.trninvcntmed / quantity ) *100);
    fillrate = Math.trunc(fillrate)

    productsTotal = productsTotal+item.trninvcntmed
    totalOrder = totalOrder+item.trninvcts
    
    if(i === 0){
      htmlContent = `<!DOCTYPE html>
                      <html>
                      <style type="text/css">
                        img {
                        display: block;
                        max-width: 100%;
                        height: auto;
                      }
                      </style>
                      <head>
                        <meta charset="utf-8">
                        <title></title>
                      </head>
                      <body>

                      <table style="width:100%">
                        <tr align="text-center">
                          <th colspan="6">FRUTAS Y VERDURAS, GTA</th>
                        </tr>
                        <tr align="text-center">
                          <th colspan="6">FLEXIBODEGA # 257-85 CALZADA AGUILAR BATRES, VILLA LOBOS GUATEMALA,GUATEMALA</th>
                        </tr>
                        <tr>
                          <td>FECHA Y HORA</td>
                          <td>${fechaFormateada}</td>
                          <td>TIENDA</td>
                          <td colspan="3">${item.tdadesc}</td>
                        </tr>
                        <tr>
                          <td>OPERADOR</td>
                          <td>${currentuser}</td>
                          <td>NO. DESPACHO</td>
                          <td>${item.trninvnum}</td>
                          <td>NO. ORDEN TIENDA</td>
                          <td>${item.trninvord}</td>
                        </tr>
                      </table>
                      <br/>
                      <table style="width:100%"  align="text-center" border="1" cellpadding="6">
                        <tr>
                          <th>Código Producto</th>
                          <th>Producto</th>
                          <th>Pedido</th>
                          <th>Despachado</th>
                          <th>UxC</th>
                          <th>Precio Unitario</th>
                          <th>SubTotal</th>
                          <th>FillRate</th>
                        </tr>`;
    }else{
      const trninvcuq_q = new Intl.NumberFormat('es-GT', {
        style: 'currency',
        currency: 'GTQ',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      }).format(item.trninvcuq);

      const trninvcts_q = new Intl.NumberFormat('es-GT', {
        style: 'currency',
        currency: 'GTQ',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      }).format(item.trninvcts);

      htmlContent = `${htmlContent} 
                    <tr>
                      <td align="right">${item.trninvprd}</td>
                      <td>${item.product}</td>
                      <td align="right">${item.quantity}</td>
                      <td align="right">${item.trninvcntmed}</td>
                      <td align="right">${item.v_uxcdesc}</td>
                      <td align="right">${trninvcuq_q}</td>
                      <td align="right">${trninvcts_q}</td>
                      <td align="right">${fillrate}%</td>
                    </tr>`; 
    }
  }// fin del for

  const totalFormated = new Intl.NumberFormat('es-GT', {
    style: 'currency',
    currency: 'GTQ',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(totalOrder);

  htmlContent = `${htmlContent} 
                  </table>
                  <br/>
                  <table style="width:100%">
                    <tr>
                      <th>TOTAL PRODUCTOS EN ORDEN:</th>
                      <td>${productsTotal}</td>
                      <th>TOTAL ORDEN:</th>
                      
                      <td>${totalFormated}</td>
                    </tr>
                    <tr>
                      <th>OBSERVACIONES:</th>
                      <td></td>
                      <th>OPERADOR:</th>
                      <td>f:________________________________</td>
                    </tr>
                  </table>

                  </body>
                  </html>`;
  
  return htmlContent
}

async function generatePdf(html) {
  const browser = await puppeteer.launch({ headless: true });
  const page = await browser.newPage();

  await page.setContent(html, { waitUntil: 'networkidle0' });

  const pdfBuffer = await page.pdf({ format: 'A4' });

  await browser.close();

  return pdfBuffer;
}


  async function getMeilProvider(order, documento){

    const sqlQuery = `select TRNINVOGT,proveedor,mails from (
                        SELECT t.TRNINVOGT,
                                    NVL((
                                        SELECT v.vdrnom 
                                        FROM vdrtab v 
                                        WHERE v.vdrcod = t.TRNINVOGT 
                                        AND ROWNUM = 1
                                    ), ' ') AS proveedor,
                                    c.mails
                            FROM trninvtab t
                            left JOIN ACCEDE_VM_MAILS c ON c.codigo = t.TRNINVOGT AND c.tipo = 1 
                            WHERE t.TRNINVORD = ${order}
                                AND t.TRNINVNUM = ${documento}
                                AND t.trninvtip = 1 and t.TRNINVOGT is not null
                        group by t.TRNINVOGT,c.mails
                    ) where rownum = 1`;

    const sql = await BD.Open(sqlQuery, [], false,cnscpc);

     if (!sql.rows || sql.rows.length === 0) {
        console.log("⚠️ NO SE ENCONTRÓ PROVEEDOR PARA ESTE DOCUMENTO");
        return {
        codigo_proveedor: null,
        nombre_proveedor: null,
        email: null
        };
    }

    return {
        codigo_proveedor: sql.rows[0][0],
        nombre_proveedor: sql.rows[0][1],
        email: sql.rows[0][2]
    };

    //return {codigo_proveedor:sql.rows[0][0], nombre_proveedor:sql.rows[0][1], email:sql.rows[0][2]}
  }

async function getDetailOrderSupplier(order,documento){

    sql = `select pdprd, pdeds,(SELECT DESMED FROM UNIMED WHERE CODMED = pdmed) as pdmedp,(SELECT cantidad FROM UNIMED WHERE CODMED = pdmed)  as pdpun,pdcnt, null SERIE, null AS FACTURA,
nvl((select vdrcod||'-'||vdrnom from vdrtab where vdrcod = pdprv and rownum = 1),' ') as proveedor,'Q '||ROUND((pdpun),2) as costo, pdval as costo_total
from portrd where pdord =  ${order}`;
           
    const result = await BD.Open(sql, [], false,cnscpc)

    let list = []

    result.rows.map(async (p,index) => {
        let obj = {
            pdprd: p[0],
            pdeds: p[1],
            pdmedp: p[2],
            pdpun: p[3],
            pdcnt: p[4],
            serie: p[5],
            factura: p[6],
            proveedor: p[7],
            costo: p[8],  
            costo_total: p[9] 
        }
        list.push(obj)
    })

    return list
    
}

async function getDetailRecepSupplier(order,documento){

    sql = `select  
            TRNINVPRD as pdprd, (SELECT INVPTMDESC FROM INVPTMTAB WHERE INVPTMCOD = TRNINVPRD AND ROWNUM = 1) as pdeds, 
            (SELECT DESMED FROM UNIMED WHERE CODMED = TRNINVUNIMED) as pdmedp, TRNINVCNTMED as pdpun, TRNINVCNT as pdcnt, nvl(TRNINVT100,' ') AS SERIE, TRNINVNUM AS FACTURA,
            nvl((select vdrcod||'-'||vdrnom from vdrtab where vdrcod = TRNINVOGT and rownum = 1),' ') as proveedor, 'Q '||ROUND((trninvfob/trninvcntmed),2) as costo, trninvfob as costo_total
            from trninvtab WHERE TRNINVORD = ${order} and TRNINVNUM = ${documento} and trninvtip = 1`;
           
    const result = await BD.Open(sql, [], false,cnscpc)

    let list = []

    result.rows.map(async (p,index) => {
        let obj = {
            pdprd: p[0],
            pdeds: p[1],
            pdmedp: p[2],
            pdpun: p[3],
            pdcnt: p[4],
            serie: p[5],
            factura: p[6],
            proveedor: p[7],
            costo: p[8],  
            costo_total: p[9] 
        }
        list.push(obj)
    })

    return list
    
}

async function getParametros(idmodulo) {
    const sql = `
        select parametro, dato
        from accede_tbl_parametro
        where idmodulo = ${idmodulo}
          and estado = 1
    `;

    const result = await BD.Open(sql, [], false, cnscpc);

    let obj = {};

    result.rows.forEach((p) => {
        obj[p[0]] = p[1];
    });

    return obj;
}

async function getDetailDistpach(documento){

    sql = `select  
            TRNINVPRD as pdprd, (SELECT INVPTMDESC FROM INVPTMTAB WHERE INVPTMCOD = TRNINVPRD AND ROWNUM = 1) as pdeds, 
            (SELECT DESMED FROM UNIMED WHERE CODMED = TRNINVUNIMED) as pdmedp, ABS(TRNINVCNTMED) as pdpun, ABS(trninvcntmed) as pdcnt, '' AS SERIE, TRNINVNUM AS FACTURA,
            nvl((select tdatda||'-'||tdadesc from tiendas where tdatda = gtbbase and rownum = 1),' ') as proveedor, 'Q '||ROUND(( (trninvfob + nvl(trninvcsq,0) ) /trninvcntmed),2) as costo, (trninvfob + nvl(trninvcsq,0) ) as costo_total
          from trninvtab 
            inner join gtatrninvtab on gtbnum = trninvnum and gtbtip = trninvtip
            WHERE TRNINVNUM = ${documento} and trninvtip = 12`;
           
    const result = await BD.Open(sql, [], false,cnscpc)

    let list = []

    result.rows.map(async (p,index) => {
        let obj = {
            pdprd: p[0],
            pdeds: p[1],
            pdmedp: p[2],
            pdpun: p[3],
            pdcnt: p[4],
            serie: p[5],
            factura: p[6],
            proveedor: p[7],
            costo: p[8],  
            costo_total: p[9] 
        }
        list.push(obj)
    })

    return list
    
}


  async function getMeilProviderOrd(order){

    const sqlQuery = `select pmprv,proveedor,mails from (
                        SELECT t.pmprv,
                                    NVL((
                                        SELECT v.vdrnom 
                                        FROM vdrtab v 
                                        WHERE v.vdrcod = t.pmprv 
                                        AND ROWNUM = 1
                                    ), ' ') AS proveedor,
                                    c.mails
                            FROM portrm t
                            left JOIN ACCEDE_VM_MAILS c ON c.codigo = t.pmprv  AND c.tipo = 1 
                            WHERE t.pmord = ${order} 
                        group by t.pmprv,c.mails
                      ) where rownum = 1`;

    const sql = await BD.Open(sqlQuery, [], false,cnscpc);

     if (!sql.rows || sql.rows.length === 0) {
        return {
        codigo_proveedor: null,
        nombre_proveedor: null,
        email: null
        };
    }

    return {
        codigo_proveedor: sql.rows[0][0],
        nombre_proveedor: sql.rows[0][1],
        email: sql.rows[0][2]
    };

    //return {codigo_proveedor:sql.rows[0][0], nombre_proveedor:sql.rows[0][1], email:sql.rows[0][2]}
  }

  
  async function getMeilProviderDispatch(documento){

    const sqlQuery = `select gtbbase,proveedor,mails from (
                        SELECT t.gtbbase,
                                    NVL((
                                        SELECT v.tdadesc 
                                        FROM tiendas v 
                                        WHERE v.tdatda = t.gtbbase 
                                        AND ROWNUM = 1
                                    ), ' ') AS proveedor,
                                    c.mails
                            FROM gtatrninvtab t
                            left JOIN ACCEDE_VM_MAILS c ON c.codigo = t.gtbbase AND c.tipo = 2
                            WHERE t.gtbnum = ${documento}
                                AND t.gtbtip = 12  and t.gtbbase is not null
                        group by t.gtbbase,c.mails
                    ) where rownum = 1`;

    const sql = await BD.Open(sqlQuery, [], false,cnscpc);

     if (!sql.rows || sql.rows.length === 0) {
        return {
        codigo_proveedor: null,
        nombre_proveedor: null,
        email: null
        };
    }

    return {
        codigo_proveedor: sql.rows[0][0],
        nombre_proveedor: sql.rows[0][1],
        email: sql.rows[0][2]
    };

    //return {codigo_proveedor:sql.rows[0][0], nombre_proveedor:sql.rows[0][1], email:sql.rows[0][2]}
  }

  
  async function insertOlg(tipo, detalleTexto, requestBody){

    const sqlQuery = `INSERT INTO accede_tbl_log (
        tipo,
        detalle,
        solicitud,
        usuario_ingreso,
        fecha_ingreso
      ) VALUES (
        :tipo,
        :detalle,
        :solicitud,
        :usuario_ingreso,
        SYSDATE
      )`;

    const binds = {
      tipo: tipo,
      detalle: Buffer.from(detalleTexto || '', 'utf8'),
      solicitud: Buffer.from(JSON.stringify(requestBody || {}), 'utf8'),
      usuario_ingreso: 'WS'
    };

    await BD.Open(sqlQuery, binds, true,cnscpc);

  }

  async function getDate(orden){
    let sql = await BD.Open(`select TO_CHAR(pmfen, 'DD/MM/YYYY') AS fecha  from portrm where pmord = ${orden} and rownum = 1`, [], false,cnscpc);


     return sql.rows[0][0];

  }

module.exports = {sendMail,getDetail,getRecipient,htmlGenerate,generatePdf,getMeilProvider,getDetailOrderSupplier,getDetailRecepSupplier,getParametros,getDetailDistpach,getMeilProviderOrd,
  getMeilProviderDispatch,insertOlg,getDate
}