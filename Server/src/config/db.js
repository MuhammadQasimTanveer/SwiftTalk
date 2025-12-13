import mysql from "mysql2/promise";

let db;
export const connectDB = async () => {
  try {
    db = mysql.createPool({
      host: "localhost",
      user: "root",
      password: "localhost@55573",
      database: "chat_app",
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
    });
    console.log("Database is connected");
  } 
  catch (err) {
    console.error("Database Error occurred", err);
    process.exit(1);
  }
};

export { db };