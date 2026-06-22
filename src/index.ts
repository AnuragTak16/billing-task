import express from 'express';
import cors from 'cors';
import { prisma } from './prisma.js';

const app = express();
app.use(express.json());
app.use(cors());

async function getCurrentMonthUsage(userId: number): Promise<number> {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const endOfMonth = new Date(
    now.getFullYear(),
    now.getMonth() + 1,
    0,
    23,
    59,
    59,
    9999,
  );

  const records = await prisma.usageRecord.findMany({
    where: {
      userId: userId,
      createdAt: {
        gte: startOfMonth,
        lte: endOfMonth,
      },
    },
    select: { usedUnits: true },
  });

  return records.reduce((sum, record) => sum + record.usedUnits, 0);
}

app.post('/usage', async (req, res): Promise<any> => {
  try {
    const { userId, action, usedUnits } = req.body;

    if (!userId || !action || usedUnits === undefined) {
      return res.status(400).json({ Error: 'missing values' });
    }

    await prisma.usageRecord.create({
      data: { userId, action, usedUnits },
    });

    res.status(201).json({ MESSAGE: 'usage record successfullly' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'internal server error' });
  }
});

app.get('/usage/:id/current-usage', async (req, res) => {
  try {
    const userId = parseInt(req.params.id);

    const activesubscription = await prisma.subscription.findFirst({
      include: { plan: true },
    });

    if (!activesubscription) {
      return res.status(404).json({ error: 'no active subscription' });
    }

    const totalUSED = await getCurrentMonthUsage(userId);
    const monthlyQuota = activesubscription.plan.monthlyQuota;
    const remainingUnits = Math.max(0, monthlyQuota - totalUSED);

    res.json({
      totalUSED,
      remainingUnits,
      activePlanInfo: activesubscription,
    });
  } catch (error) {
    (console.error(error),
      res.status(500).json({ error: 'internal server error' }));
  }
});

app.get('/user/:id/billing-summary', async (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    const activesubscription = await prisma.subscription.findFirst({
      where: { userId: userId, isActive: true },
      include: { plan: true },
    });
    if (!activesubscription) {
      return res.status(404).json({ error: 'no active subscription' });
    }

    const totalUSED = await getCurrentMonthUsage(userId);
    const planQuota = activesubscription.plan.monthlyQuota;
    const extraChargePerUnit = Number(
      activesubscription.plan.extraChargePErUnit,
    );

    let extraunits = 0;
    let extraCharge = 0;

    if (totalUSED > planQuota) {
      extraunits = totalUSED - planQuota;
      extraCharge = extraunits * extraChargePerUnit;
    }

    res.json({
      totalUSED,
      planQuota,
      extraunits,
      extraCharge: Number(extraCharge.toFixed(2)),
      activePlanInfo: activesubscription.plan,
    });
  } catch (error) {
    (console.error(error),
      res.status(500).json({ error: 'internal server error' }));
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(process.env.DATABASE_URL);
});
function async(
  req: any,
  res: any,
): import('express-serve-static-core').RequestHandler<
  { id: string },
  any,
  any,
  import('qs').ParsedQs,
  Record<string, any>
> {
  throw new Error('Function not implemented.');
}
