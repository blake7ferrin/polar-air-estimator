import "dotenv/config";
import type { IncomingMessage, ServerResponse } from "node:http";
import express from "express";
import { buildApplication, type ExpressApp } from "../server/_core/buildApplication";

let initPromise: Promise<ExpressApp> | null = null;

function getApp(): Promise<ExpressApp> {
  if (!initPromise) {
    initPromise = (async () => {
      const app = express();
      await buildApplication(app, null);
      return app;
    })();
  }
  return initPromise;
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const app = await getApp();
  await new Promise<void>((resolve, reject) => {
    const onFinished = () => resolve();
    res.once("finish", onFinished);
    res.once("close", onFinished);
    try {
      (app as (req: IncomingMessage, res: ServerResponse) => void)(req, res);
    } catch (e) {
      res.off("finish", onFinished);
      res.off("close", onFinished);
      reject(e);
    }
  });
}
