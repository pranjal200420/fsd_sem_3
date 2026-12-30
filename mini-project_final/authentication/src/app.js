import express from 'express';
import morgan from 'morgan';
import authRouter from './routes/auth.routes.js';
import cookieParser from 'cookie-parser';

const app = express();


app.use(express.json());
app.use(morgan("dev"));
app.use(cookieParser());


app.use("/api/auth", authRouter);

app.use((error, req, res, next) => {
    console.error(error);
    res.status(error.status || 500).json({
        message: error.message || "Internal server error"
    });
});

export default app;