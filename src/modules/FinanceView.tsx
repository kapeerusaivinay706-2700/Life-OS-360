import React, { useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { PiggyBank, Plus, Trash2, Wallet } from 'lucide-react';
import {
  AnimatedListItem,
  AnimatedProgressBar,
  AnimatedSection,
  FeatureGuideBanner,
} from '../components/common/MotionPrimitives';
import type { FinanceTransaction, LifeOSState } from '../types/lifeos';
import { computeFinanceSummary } from '../utils/analytics';

interface FinanceViewProps {
  state: LifeOSState;
  onUpdate: (updater: (prev: LifeOSState) => LifeOSState) => void;
}

export const FinanceView: React.FC<FinanceViewProps> = ({ state, onUpdate }) => {
  const { finance } = state;
  const summary = computeFinanceSummary(finance);

  const [txTitle, setTxTitle] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txType, setTxType] = useState<FinanceTransaction['type']>('expense');
  const [txCat, setTxCat] = useState<FinanceTransaction['category']>('Education');

  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState('');

  const handleAddTx = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(txAmount);
    if (!txTitle.trim() || !num || num <= 0) return;
    onUpdate((prev) => ({
      ...prev,
      finance: {
        ...prev.finance,
        transactions: [
          {
            id: `fin-${Date.now().toString(36)}`,
            title: txTitle.trim(),
            amount: num,
            type: txType,
            category: txCat,
            date: new Date().toISOString().slice(0, 10),
          },
          ...prev.finance.transactions,
        ],
      },
    }));
    setTxTitle('');
    setTxAmount('');
  };

  const deleteTx = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      finance: {
        ...prev.finance,
        transactions: prev.finance.transactions.filter((t) => t.id !== id),
      },
    }));
  };

  const updateBudget = (val: number) => {
    onUpdate((prev) => ({
      ...prev,
      finance: { ...prev.finance, monthlyBudget: Math.max(0, val) },
    }));
  };

  const handleAddSavingsGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const targetNum = Number(goalTarget);
    if (!goalTitle.trim() || !targetNum || targetNum <= 0) return;
    onUpdate((prev) => ({
      ...prev,
      finance: {
        ...prev.finance,
        savingsGoals: [
          ...prev.finance.savingsGoals,
          {
            id: `sg-${Date.now().toString(36)}`,
            title: goalTitle.trim(),
            saved: 0,
            target: targetNum,
          },
        ],
      },
    }));
    setGoalTitle('');
    setGoalTarget('');
  };

  const addSavingsDeposit = (id: string, delta: number) => {
    onUpdate((prev) => ({
      ...prev,
      finance: {
        ...prev.finance,
        savingsGoals: prev.finance.savingsGoals.map((sg) =>
          sg.id === id ? { ...sg, saved: Math.max(0, sg.saved + delta) } : sg
        ),
      },
    }));
  };

  const deleteSavingsGoal = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      finance: {
        ...prev.finance,
        savingsGoals: prev.finance.savingsGoals.filter((sg) => sg.id !== id),
      },
    }));
  };

  const categoryEntries = Object.entries(summary.byCategory);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">Personal Finance</h1>
        <p className="text-xs text-slate-400">
          Income, expenses, monthly budget & savings goals · Local personal ledger only (no external bank connections)
        </p>
      </div>

      <FeatureGuideBanner
        title="How to manage Personal Finance"
        summary="Set a monthly budget, log income/expenses, view category breakdown, and fund savings goals"
        steps={[
          {
            title: 'Monthly Budget & KPIs',
            detail: 'Enter your monthly budget in ₹—as you add expenses, budget used % and net balance recalculate automatically.',
          },
          {
            title: 'Income & Expense Ledger',
            detail: 'Record pocket allowance, freelance earnings, food, tech, or study expenses with categories.',
          },
          {
            title: 'Savings Goals',
            detail: 'Create targets (e.g., Laptop upgrade or Exam fee) and click +₹500 whenever you set funds aside.',
          },
        ]}
      />

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <AnimatedSection className="control-surface rounded-xl p-4">
          <p className="text-xs text-slate-400">Total Income</p>
          <p className="font-mono-num text-xl font-bold text-emerald-300 mt-1">
            ₹{summary.totalIncome.toLocaleString()}
          </p>
        </AnimatedSection>
        <AnimatedSection delay={0.04} className="control-surface rounded-xl p-4">
          <p className="text-xs text-slate-400">Total Expenses</p>
          <p className="font-mono-num text-xl font-bold text-rose-300 mt-1">
            ₹{summary.totalExpenses.toLocaleString()}
          </p>
        </AnimatedSection>
        <AnimatedSection delay={0.08} className="control-surface rounded-xl p-4">
          <p className="text-xs text-slate-400">Net Balance</p>
          <p className="font-mono-num text-xl font-bold text-white mt-1">
            ₹{summary.netBalance.toLocaleString()}
          </p>
        </AnimatedSection>
        <AnimatedSection delay={0.12} className="control-surface rounded-xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Monthly Budget</span>
            <span className="font-mono-num text-cyan-300">{summary.budgetUsedPct}% used</span>
          </div>
          <input
            type="number"
            aria-label="Monthly budget"
            value={finance.monthlyBudget}
            onChange={(e) => updateBudget(Number(e.target.value))}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-sm font-mono-num text-white"
          />
        </AnimatedSection>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Ledger */}
        <AnimatedSection delay={0.05} className="lg:col-span-2 control-surface rounded-xl p-4 space-y-4">
          <div className="flex items-center gap-2">
            <Wallet className="h-4 w-4 text-cyan-400" />
            <h2 className="font-display text-sm font-semibold text-white">Income & Expense Ledger</h2>
          </div>

          <form onSubmit={handleAddTx} className="grid grid-cols-1 sm:grid-cols-5 gap-2">
            <input
              type="text"
              value={txTitle}
              onChange={(e) => setTxTitle(e.target.value)}
              placeholder="Description..."
              className="sm:col-span-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
            />
            <input
              type="number"
              value={txAmount}
              onChange={(e) => setTxAmount(e.target.value)}
              placeholder="Amount ₹"
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white font-mono-num"
            />
            <select
              aria-label="Transaction type"
              value={txType}
              onChange={(e) => setTxType(e.target.value as FinanceTransaction['type'])}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-200"
            >
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>
            <div className="flex gap-1.5">
              <select
                aria-label="Spending category"
                value={txCat}
                onChange={(e) => setTxCat(e.target.value as FinanceTransaction['category'])}
                className="flex-1 min-w-0 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-200"
              >
                <option value="Education">Education</option>
                <option value="Food">Food</option>
                <option value="Tech">Tech</option>
                <option value="Transport">Transport</option>
                <option value="Allowance">Allowance</option>
                <option value="Freelance">Freelance</option>
                <option value="Other">Other</option>
              </select>
              <button type="submit" aria-label="Add transaction" className="rounded-lg bg-cyan-500 px-2.5 py-1.5 text-xs font-semibold text-slate-950">
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>

          <div className="divide-y divide-slate-800/70">
            {finance.transactions.length === 0 ? (
              <p className="py-4 text-xs text-slate-400">
                No transactions recorded yet. Log an income or expense entry above.
              </p>
            ) : (
              <AnimatePresence initial={false}>
                {finance.transactions.map((tx) => (
                  <AnimatedListItem key={tx.id} className="flex items-center justify-between py-2.5 text-xs">
                    <div>
                      <p className="font-medium text-slate-200">{tx.title}</p>
                      <p className="text-slate-400">
                        {tx.category} · <span className="font-mono-num">{tx.date}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className={`font-mono-num font-semibold ${
                          tx.type === 'income' ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'}₹{tx.amount.toLocaleString()}
                      </span>
                      <button
                        type="button"
                        onClick={() => deleteTx(tx.id)}
                        aria-label={`Delete ${tx.title}`}
                        className="text-slate-500 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </AnimatedListItem>
                ))}
              </AnimatePresence>
            )}
          </div>
        </AnimatedSection>

        {/* Spending Breakdown + Savings */}
        <div className="space-y-4">
          <AnimatedSection delay={0.08} className="control-surface rounded-xl p-4 space-y-3">
            <h2 className="font-display text-sm font-semibold text-white">Spending Categories</h2>
            <div className="space-y-2.5">
              {categoryEntries.length === 0 ? (
                <p className="text-xs text-slate-400">No expenses logged yet.</p>
              ) : (
                categoryEntries.map(([cat, amt]) => {
                  const pct = summary.totalExpenses > 0 ? Math.round((amt / summary.totalExpenses) * 100) : 0;
                  return (
                    <div key={cat} className="space-y-1 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-300">{cat}</span>
                        <span className="font-mono-num text-white">₹{amt.toLocaleString()} ({pct}%)</span>
                      </div>
                      <AnimatedProgressBar
                        pct={pct}
                        barClassName="bg-cyan-400"
                        trackClassName="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden"
                      />
                    </div>
                  );
                })
              )}
            </div>
          </AnimatedSection>

          <AnimatedSection delay={0.12} className="control-surface rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2">
              <PiggyBank className="h-4 w-4 text-cyan-400" />
              <h2 className="font-display text-sm font-semibold text-white">Savings Goals</h2>
            </div>

            <form onSubmit={handleAddSavingsGoal} className="flex flex-wrap gap-1.5">
              <input
                type="text"
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                placeholder="Goal title..."
                className="flex-1 min-w-[110px] rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
              />
              <input
                type="number"
                value={goalTarget}
                onChange={(e) => setGoalTarget(e.target.value)}
                placeholder="Target ₹"
                className="w-24 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white font-mono-num"
              />
              <button
                type="submit"
                aria-label="Add savings goal"
                className="rounded-lg bg-cyan-500 px-2.5 py-1.5 text-xs font-semibold text-slate-950"
              >
                Add
              </button>
            </form>

            {finance.savingsGoals.length === 0 ? (
              <p className="text-xs text-slate-400">No savings goals added yet.</p>
            ) : (
              <div className="space-y-3">
                <AnimatePresence initial={false}>
                  {finance.savingsGoals.map((sg) => {
                    const pct = Math.min(100, Math.round((sg.saved / Math.max(1, sg.target)) * 100));
                    return (
                      <AnimatedListItem key={sg.id} className="space-y-1.5 text-xs rounded-lg bg-slate-900/60 p-2.5 border border-slate-800">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-200 font-medium truncate">{sg.title}</span>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono-num text-cyan-300">
                              ₹{sg.saved.toLocaleString()} / ₹{sg.target.toLocaleString()}
                            </span>
                            <button
                              type="button"
                              onClick={() => deleteSavingsGoal(sg.id)}
                              aria-label={`Delete savings goal ${sg.title}`}
                              className="text-slate-500 hover:text-rose-400"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                        <AnimatedProgressBar
                          pct={pct}
                          barClassName="bg-emerald-400"
                          trackClassName="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden"
                        />
                        <div className="flex gap-1.5 pt-0.5">
                          <button
                            type="button"
                            onClick={() => addSavingsDeposit(sg.id, 500)}
                            className="rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-mono-num text-emerald-200 hover:bg-emerald-500/20"
                          >
                            +₹500
                          </button>
                          <button
                            type="button"
                            onClick={() => addSavingsDeposit(sg.id, -500)}
                            className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[11px] font-mono-num text-slate-300"
                          >
                            -₹500
                          </button>
                        </div>
                      </AnimatedListItem>
                    );
                  })}
                </AnimatePresence>
              </div>
            )}
          </AnimatedSection>
        </div>
      </div>
    </div>
  );
};
