'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Zap, BrainCircuit, ShieldCheck, Activity, Info } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export default function ExplainabilityEngine() {
  const [models, setModels] = useState([]);
  const [datasets, setDatasets] = useState([]);
  const [selectedModel, setSelectedModel] = useState('');
  const [selectedDataset, setSelectedDataset] = useState('');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : '';

  useEffect(() => {
    const fetchData = async () => {
      const headers = { Authorization: `Bearer ${token}` };
      const [mRes, dRes] = await Promise.all([
        fetch('http://localhost:8000/upload/models', { headers }),
        fetch('http://localhost:8000/upload/datasets', { headers })
      ]);
      const mData = await mRes.json();
      const dData = await dRes.json();
      setModels(mData.models || []);
      setDatasets(dData.datasets || []);
    };
    fetchData();
  }, [token]);

  useEffect(() => {
    if (selectedModel && selectedDataset) runAnalysis();
  }, [selectedModel, selectedDataset]);

  const runAnalysis = async () => {
    setLoading(true);
    try {
      const res = await fetch('http://localhost:8000/explain/analyze', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model_id: selectedModel, dataset_id: selectedDataset })
      });
      const result = await res.json();
      setData(result);
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 p-6 md:p-12">
      <div className="max-w-6xl mx-auto space-y-8">
        
        {/* Centered Header */}
        <div className="text-center space-y-2 border-b border-zinc-800 pb-8">
          <div className="flex justify-center items-center gap-3">
            <BrainCircuit className="w-10 h-10 text-indigo-500" />
            <h1 className="text-4xl font-extrabold tracking-tighter">Explainability Engine</h1>
          </div>
          <p className="text-zinc-400 max-w-2xl mx-auto">
            Deconstruct model logic using SHAP values and local interpretable explanations to ensure transparent AI decision-making.
          </p>
        </div>

        {/* Dynamic Selectors */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Select value={selectedModel} onValueChange={setSelectedModel}>
            <SelectTrigger className="bg-zinc-900 border-zinc-800 h-12">
              <SelectValue placeholder="Target Model" />
            </SelectTrigger>
            <SelectContent className="bg-zinc-900 border-zinc-800 text-zinc-200">
              {models.map((m: any) => <SelectItem key={m.id} value={m.id.toString()}>{m.filename}</SelectItem>)}
            </SelectContent>
          </Select>

          <Select value={selectedDataset} onValueChange={setSelectedDataset}>
            <SelectTrigger className="bg-zinc-900 border-zinc-800 h-12">
              <SelectValue placeholder="Analysis Dataset" />
            </SelectTrigger>
            <SelectContent className="bg-zinc-900 border-zinc-800 text-zinc-200">
              {datasets.map((d: any) => <SelectItem key={d.id} value={d.id.toString()}>{d.filename}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 space-y-4">
            <Activity className="w-12 h-12 text-indigo-500 animate-spin" />
            <p className="text-zinc-500 font-mono text-sm uppercase tracking-widest text-center">Calculating SHAP Values...<br/>This may take a moment for large datasets.</p>
          </div>
        ) : data && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-in fade-in duration-500">
            
            {/* Interpretability Score Card */}
            <Card className="lg:col-span-4 bg-zinc-900/40 border-zinc-800 overflow-hidden">
              <div className="h-1.5 w-full bg-indigo-500" />
              <CardHeader>
                <CardTitle className="text-zinc-400 text-xs uppercase tracking-widest">Model Clarity</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col items-center justify-center py-6">
                <div className="relative flex items-center justify-center">
                   <svg className="w-32 h-32 transform -rotate-90">
                    <circle cx="64" cy="64" r="58" stroke="currentColor" strokeWidth="8" fill="transparent" className="text-zinc-800" />
                    <circle cx="64" cy="64" r="58" stroke="currentColor" strokeWidth="8" fill="transparent" 
                      strokeDasharray={364.4} strokeDashoffset={364.4 - (364.4 * (data.interpretability_score / 10))}
                      className="text-indigo-500 transition-all duration-1000" />
                  </svg>
                  <span className="absolute text-3xl font-bold font-mono">{data.interpretability_score}</span>
                </div>
                <Badge variant="outline" className="mt-6 border-indigo-500/30 text-indigo-400">High Interpretability</Badge>
              </CardContent>
            </Card>

            {/* Global Importance Chart */}
            <Card className="lg:col-span-8 bg-zinc-900/40 border-zinc-800">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Zap className="w-5 h-5 text-yellow-500" /> Global Feature Impact
                </CardTitle>
                <CardDescription>Average absolute SHAP values (Magnitude of Influence)</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={data.shap_values} layout="vertical" margin={{ left: 40 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1f1f23" horizontal={false} />
                    <XAxis type="number" hide />
                    <YAxis dataKey="feature" type="category" stroke="#71717a" fontSize={12} width={100} />
                    <Tooltip 
                        cursor={{fill: '#18181b'}}
                        contentStyle={{ backgroundColor: '#09090b', border: '1px solid #27272a', borderRadius: '8px' }}
                    />
                    <Bar dataKey="abs" fill="#6366f1" radius={[0, 4, 4, 0]} barSize={20} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Feature Impact Breakdown (Waterfall logic) */}
            <Card className="lg:col-span-12 bg-zinc-900/40 border-zinc-800">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Info className="w-5 h-5 text-indigo-400" /> Feature-Level Contribution
                </CardTitle>
                <CardDescription>Directional impact of each feature on the model output</CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-6">
                {data.shap_values.map((item: any, i: number) => (
                  <div key={i} className="space-y-1">
                    <div className="flex justify-between text-xs font-mono">
                      <span className="text-zinc-300">{item.feature}</span>
                      <span className={item.value > 0 ? "text-emerald-400" : "text-rose-400"}>
                        {item.value > 0 ? "+" : ""}{item.value.toFixed(4)}
                      </span>
                    </div>
                    <div className="h-2 w-full bg-zinc-800 rounded-full overflow-hidden flex">
                        <div 
                          className={`h-full ${item.value > 0 ? "bg-emerald-500 ml-auto" : "bg-rose-500 mr-auto"}`} 
                          style={{ width: `${Math.min(item.abs * 200, 100)}%` }}
                        />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}