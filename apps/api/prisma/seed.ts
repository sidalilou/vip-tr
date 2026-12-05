import dotenv from "dotenv";
dotenv.config({path:"../../.env"});
import {Pool}from"pg";import{PrismaPg}from"@prisma/adapter-pg";import{PrismaClient}from"../generated/client";
const pool=new Pool({connectionString:process.env.DATABASE_URL});const prisma=new PrismaClient({adapter:new PrismaPg(pool)});
console.log("Database ready. Create data by using the public API.");
await prisma.$disconnect();await pool.end();
