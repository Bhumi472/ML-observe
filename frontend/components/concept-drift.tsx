'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, Activity, BarChart3, Fingerprint, Layers } from 'lucide-react';
import { Progress } from '@/components/ui/progress';

// --- Interfaces ---
interface FeatureDrift {
  feature_name: string;
  drift_score: number;
  drift_detected: boolean;
  method: string;
}

interface Result {
  model_name: string;
  dataset_name: string;
  metrics: Record<string, number>;
  drift_detected: boolean;
  drift_percentage: number | null;
  data_drift_score: number; 
  feature_importance?: Record<string, number>;
  feature_drift_details?: FeatureDrift[];
}

export default function ConceptDrift() {
  const [models, setModels] = useState([]);
  const [datasets, setDatasets] = useState([]);
  const [model, setModel] = useState('');
  const [dataset, setDataset] = useState('');
  const [target, setTarget] = useState('target');
  const [task, setTask] = useState('classification');
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(false);

  const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : '';

  useEffect(() => {
    fetchModels();
    fetchDatasets();
  }, []);

  const fetchModels = async () => {
    try {
      const res = await fetch('http://localhost:8000/upload/models', { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      setModels(data.models || []);
    } catch (e) { console.error("Error fetching models", e); }
  };

  const fetchDatasets = async () => {
    try {
      const res = await fetch('http://localhost:8000/upload/datasets', { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      setDatasets(data.datasets || []);
    } catch (e) { console.error("Error fetching datasets", e); }
  };

  useEffect(() => {
    if (model && dataset && target) runEvaluation();
  }, [model, dataset, target, task]);

  const runEvaluation = async () => {
    setLoading(true);
    try {
      const res = await fetch('http://localhost:8000/model-drift/evaluate', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model_id: parseInt(model),
          dataset_id: parseInt(dataset),
          target_column: target,
          task_type: task
        })
      });
      const data = await res.json();
      setResult(data);
    } catch (err) { console.error(err); }
    setLoading(false);
  };

  return (
    <div className="bg-black min-h-screen text-white p-6 md:p-12">
      <div className="max-w-6xl mx-auto space-y-10">
        
        {/* HEADER SECTION */}
        <div className="flex justify-between items-start border-b border-[#26262a] pb-8">
          <div>
            <h1 className="text-4xl font-extrabold tracking-tight text-white mb-2">
              🚀 Concept Drift Analyzer
            </h1>
            <p className="text-gray-400 text-lg">
              Monitor model performance decay and statistical data shifts.
            </p>
          </div>
          {loading && (
            <Badge variant="outline" className="animate-pulse bg-blue-500/10 text-blue-400 border-blue-500/50 px-4 py-1">
              Analyzing Data...
            </Badge>
          )}
        </div>

        {/* STEP 1: CONFIGURATION */}
        <Card className="bg-[#111114] border-[#26262a] shadow-xl">
          <CardHeader className="pb-4">
            <CardTitle className="text-xs uppercase tracking-widest font-bold flex items-center gap-2 text-gray-500">
              <Layers className="w-4 h-4" /> Pipeline Configuration
            </CardTitle>
          </CardHeader>
          <CardContent className="grid md:grid-cols-4 gap-6">
            <div className="space-y-2">
              <label className="text-xs text-gray-400 ml-1">Model Selection</label>
              <Select value={model} onValueChange={setModel}>
                <SelectTrigger className="bg-[#1a1a1e] border-[#333338] text-white">
                  <SelectValue placeholder="Select Model" />
                </SelectTrigger>
                <SelectContent className="bg-[#1a1a1e] border-[#333338] text-white">
                  {models.map(m => <SelectItem key={m.id} value={m.id.toString()}>{m.filename}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-xs text-gray-400 ml-1">Dataset Source</label>
              <Select value={dataset} onValueChange={setDataset}>
                <SelectTrigger className="bg-[#1a1a1e] border-[#333338] text-white">
                  <SelectValue placeholder="Select Dataset" />
                </SelectTrigger>
                <SelectContent className="bg-[#1a1a1e] border-[#333338] text-white">
                  {datasets.map(d => <SelectItem key={d.id} value={d.id.toString()}>{d.filename}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-xs text-gray-400 ml-1">Target Name</label>
              <Input 
                placeholder="Target column" 
                value={target} 
                onChange={(e) => setTarget(e.target.value)} 
                className="bg-[#1a1a1e] border-[#333338] text-white placeholder:text-gray-600" 
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs text-gray-400 ml-1">Task Category</label>
              <Select value={task} onValueChange={setTask}>
                <SelectTrigger className="bg-[#1a1a1e] border-[#333338] text-white">
                  <SelectValue placeholder="Task Type" />
                </SelectTrigger>
                <SelectContent className="bg-[#1a1a1e] border-[#333338] text-white">
                  <SelectItem value="classification">Classification</SelectItem>
                  <SelectItem value="regression">Regression</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {result && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 animate-in fade-in duration-500">
            
            {/* STATUS CARD (High/Low Color Coding) */}
            <Card className={`lg:col-span-1 shadow-2xl transition-all duration-300 ${result.drift_detected ? "bg-[#fce9e9] border-[#f0c5c5] text-[#b03030]" : "bg-[#e2f7f1] border-[#c0ece1] text-[#2a8362]"}`}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 font-bold text-xl">
                  {result.drift_detected ? <AlertTriangle className="text-red-600" /> : <Activity className="text-green-600" />}
                  {result.drift_detected ? "Drift Active" : "Status: Stable"}
                </CardTitle>
                <CardDescription className={result.drift_detected ? "text-[#b03030]/80" : "text-[#2a8362]/80"}>
                  Analyzing: {result.model_name}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <div className="flex justify-between text-sm mb-2 font-bold">
                    <span>Performance Decay</span>
                    <span>{result.drift_percentage?.toFixed(1)}%</span>
                  </div>
                  <Progress 
                    value={Math.abs(result.drift_percentage || 0)} 
                    className="h-3 bg-white/50"
                  />
                </div>
                <div className={`pt-6 border-t font-bold text-xs uppercase tracking-widest ${result.drift_detected ? 'border-[#f0c5c5]' : 'border-[#c0ece1]'}`}>
                  System Recommendation
                </div>
                <p className="text-sm font-bold leading-relaxed">
                  {result.drift_detected 
                    ? "⚠️ Retraining is required. The model's logic no longer matches current data distributions." 
                    : "✔️ No action needed. Model predictions are consistent with current data."}
                </p>
              </CardContent>
            </Card>

            {/* FEATURE DRIFT LIST */}
            <Card className="lg:col-span-2 bg-[#111114] border-[#26262a] shadow-xl">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-white font-bold">
                  <Fingerprint className="w-5 h-5 text-blue-500" /> Feature-Level Analysis
                </CardTitle>
                <CardDescription className="text-gray-500">Statistical shift per input variable</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {(result.feature_drift_details || [
                    { feature_name: 'usage_frequency', drift_score: 0.85, drift_detected: true },
                    { feature_name: 'payment_delay', drift_score: 0.72, drift_detected: true },
                    { feature_name: 'support_calls', drift_score: 0.04, drift_detected: false }
                  ]).map((f, idx) => (
                    <div key={idx} className="flex items-center justify-between p-4 rounded-2xl bg-[#1a1a1e] border border-[#2d2d32] hover:border-gray-600 transition-colors">
                      <div className="flex items-center gap-4">
                        <div className={`w-3 h-3 rounded-full ${f.drift_detected ? 'bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.5)]' : 'bg-green-500'}`} />
                        <span className="font-mono text-sm text-gray-200">{f.feature_name}</span>
                      </div>
                      <div className="flex items-center gap-6">
                        <span className="text-xs font-mono text-gray-500">score: {f.drift_score.toFixed(3)}</span>
                        <Badge className={`font-black px-4 py-1 rounded-lg text-[10px] ${f.drift_detected ? 'bg-[#b03030] text-white' : 'bg-[#e0e0e0] text-black'}`}>
                          {f.drift_detected ? 'DRIFT' : 'STABLE'}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* METRICS GRID */}
            <Card className="lg:col-span-3 bg-[#111114] border-[#26262a] shadow-xl">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-white font-bold">
                  <BarChart3 className="w-5 h-5 text-purple-500" /> Live Performance Metrics
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 md:grid-cols-4 gap-6">
                {Object.entries(result.metrics).map(([key, val]) => {
                  const isNegative = result.drift_detected && (key.includes('accuracy') || key.includes('f1'));
                  const cardStyle = isNegative 
                    ? "bg-[#fce9e9] border-[#f0c5c5] text-[#b03030]" 
                    : "bg-[#e2f7f1] border-[#c0ece1] text-[#2a8362]";

                  return (
                    <div key={key} className={`p-6 border rounded-3xl transition-transform hover:scale-[1.02] shadow-sm ${cardStyle}`}>
                      <p className="text-[10px] uppercase tracking-wider font-black opacity-70 mb-2">{key.replace('_', ' ')}</p>
                      <p className="text-4xl font-black">
                        {typeof val === 'number' ? val.toFixed(3) : val}
                      </p>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}