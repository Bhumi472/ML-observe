'use client';

import { useState, useEffect } from 'react';
import {
  Card, CardContent, CardHeader, CardTitle
} from '@/components/ui/card';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from '@/components/ui/select';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, LineChart, Line, Cell, ReferenceLine
} from 'recharts';

export function DriftDetection() {

  const [datasets, setDatasets] = useState<any[]>([]);
  const [ref, setRef] = useState('');
  const [curr, setCurr] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [history, setHistory] = useState<any>({});

  const token = typeof window !== 'undefined'
    ? localStorage.getItem('access_token')
    : '';

  // =========================
  // FETCH DATASETS
  // =========================
  useEffect(() => {
    fetch('http://localhost:8000/upload/datasets', {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store'
    })
      .then(res => res.json())
      .then(data => {
        const list = data.datasets || [];
        setDatasets(list);

        if (list.length >= 2) {
          setCurr(list[0].id.toString());
          setRef(list[1].id.toString());
        }
      });
  }, []);

  // =========================
  // AUTO RUN DRIFT
  // =========================
  useEffect(() => {
    if (ref && curr) analyze();
  }, [ref, curr]);

  const analyze = async () => {
    const res = await fetch('http://localhost:8000/drift/analyze', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        reference_dataset_id: parseInt(ref),
        current_dataset_id: parseInt(curr)
      })
    });

    const data = await res.json();
    const dr = data.drift_results || [];

    setResults(dr);

    // Only fetch history of current features
    const featureNames = dr.map((f: any) => f.feature_name).join(',');

    const hres = await fetch(
      `http://localhost:8000/drift/history?features=${featureNames}`,
      {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store'
      }
    );

    const hdata = await hres.json();
    setHistory(hdata.history || {});
  };

  // =========================
  // HELPERS
  // =========================
  const getColor = (score: number) => {
    if (score > 0.2) return '#ef4444';   // red
    if (score > 0.1) return '#facc15';   // yellow
    return '#22c55e';                   // green
  };

  const getLabel = (score: number) => {
    if (score > 0.2) return 'High';
    if (score > 0.1) return 'Medium';
    return 'Low';
  };

  // =========================
  // UI
  // =========================
  return (
    <div className="p-8 space-y-8">

      <h1 className="text-3xl font-bold">🚀 Drift Detection Dashboard</h1>

      {/* ================= DATASET SELECT ================= */}
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle>Select Datasets</CardTitle>
        </CardHeader>

        <CardContent className="grid grid-cols-2 gap-4">
          <Select value={ref} onValueChange={setRef}>
            <SelectTrigger><SelectValue placeholder="Reference Dataset" /></SelectTrigger>
            <SelectContent>
              {datasets.map(d => (
                <SelectItem key={d.id} value={d.id.toString()}>
                  {d.filename}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={curr} onValueChange={setCurr}>
            <SelectTrigger><SelectValue placeholder="Current Dataset" /></SelectTrigger>
            <SelectContent>
              {datasets.map(d => (
                <SelectItem key={d.id} value={d.id.toString()}>
                  {d.filename}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* ================= SUMMARY ================= */}
      <div className="grid grid-cols-3 gap-4">

        <Card className="bg-green-100 border border-green-300">
          <CardContent className="pt-4">
            <p className="text-green-800 text-sm font-medium">Low Drift</p>
            <p className="text-2xl font-bold text-green-900">
              {results.filter(r => r.drift_score <= 0.1).length}
            </p>
          </CardContent>
        </Card>

        <Card className="bg-yellow-100 border border-yellow-300">
          <CardContent className="pt-4">
            <p className="text-yellow-800 text-sm font-medium">Medium Drift</p>
            <p className="text-2xl font-bold text-yellow-900">
              {results.filter(r => r.drift_score > 0.1 && r.drift_score <= 0.2).length}
            </p>
          </CardContent>
        </Card>

        <Card className="bg-red-100 border border-red-300">
          <CardContent className="pt-4">
            <p className="text-red-800 text-sm font-medium">High Drift</p>
            <p className="text-2xl font-bold text-red-900">
              {results.filter(r => r.drift_score > 0.2).length}
            </p>
          </CardContent>
        </Card>

      </div>

      {/* ================= BAR CHART ================= */}
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle>📊 Drift Scores by Feature</CardTitle>
        </CardHeader>

        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={results}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="feature_name" />
              <YAxis />

              <Tooltip
                content={({ payload }) => {
                  if (!payload || payload.length === 0) return null;
                  const d = payload[0].payload;
                  return (
                    <div className="bg-black text-white p-3 rounded">
                      <p><b>{d.feature_name}</b></p>
                      <p>Score: {d.drift_score.toFixed(3)}</p>
                      <p>Status: {getLabel(d.drift_score)}</p>
                    </div>
                  );
                }}
              />

              <Bar dataKey="drift_score" radius={[8, 8, 0, 0]}>
                {results.map((entry, index) => (
                  <Cell key={index} fill={getColor(entry.drift_score)} />
                ))}
              </Bar>

            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* ================= HISTORY ================= */}
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle>📈 Drift Trend Over Time</CardTitle>
          <p className="text-sm text-muted-foreground">
            Higher value = more drift
          </p>
        </CardHeader>

        <CardContent>
          {Object.entries(history).map(([feature, h]: any) => (
            <div key={feature} className="mb-8">

              <h4 className="font-semibold text-lg mb-2">
                Feature: {feature}
              </h4>

              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={h}>
                  <CartesianGrid strokeDasharray="3 3" />

                  <XAxis
                    dataKey="timestamp"
                    tickFormatter={(val) =>
                      new Date(val).toLocaleDateString()
                    }
                  />

                  <YAxis domain={[0, 1]} />

                  <Tooltip
                    labelFormatter={(val) =>
                      new Date(val).toLocaleString()
                    }
                  />

                  {/* Threshold lines */}
                  <ReferenceLine y={0.1} stroke="orange" strokeDasharray="3 3" />
                  <ReferenceLine y={0.2} stroke="red" strokeDasharray="3 3" />

                  <Line
                    type="monotone"
                    dataKey="drift_score"
                    stroke="#6366f1"
                    strokeWidth={3}
                    dot={{ r: 4 }}
                  />

                </LineChart>
              </ResponsiveContainer>

            </div>
          ))}
        </CardContent>
      </Card>

    </div>
  );
}