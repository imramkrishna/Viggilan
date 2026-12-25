import { Router } from "express";
import { billingRouter } from "./billing";
import { chatsRouter } from "./chats";
import { docsRouter } from "./docs";
import { incidentsRouter } from "./incidents";
import { meRouter } from "./me";
import { opsRouter } from "./ops";
import { usageRouter } from "./usage";

export const apiRouter = Router();

apiRouter.use("/me", meRouter);
apiRouter.use("/chats", chatsRouter);
apiRouter.use("/docs", docsRouter);
apiRouter.use("/incidents", incidentsRouter);
apiRouter.use("/ops", opsRouter);
apiRouter.use("/usage", usageRouter);
apiRouter.use("/billing", billingRouter);
