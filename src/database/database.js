const oracledb = require('oracledb');
oracledb.initOracleClient({ libDir: 'C:\\oracle\\instantclient_21_19' }); // asegúrate de que esta ruta sea válida

cnscpc = {
  user: 'SBARRIO',
  password: 'D0$m1l15',
  connectString: '10.1.182.6:1521/CPC'
}

cnsprod = {
  user: 'SBARRIO',
  password: 'sb4rr10g74',
  connectString: '10.1.0.187:1521/ORCL'
}


async function OpenMany(sql, binds, autoCommit,connect) {
    let cnn = await oracledb.getConnection(connect);
    let result = await cnn.executeMany(sql, binds, { autoCommit });
    cnn.release();
    return result;
}

async function Open(sql, binds, autoCommit,connect) {

    let cnn = await oracledb.getConnection(connect);
    let result = await cnn.execute(sql, binds, { autoCommit });
    cnn.release();
    return result;
}

exports.OpenMany = OpenMany;
exports.Open = Open;