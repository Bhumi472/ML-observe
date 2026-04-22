'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

export function DataQuality() {
  const [datasets, setDatasets] = useState([]);
  const [selectedDataset, setSelectedDataset] = useState('');

  const [qualityMetrics, setQualityMetrics] = useState([]);
  const [missingValuesData, setMissingValuesData] = useState([]);
  const [schemaData, setSchemaData] = useState([]);
  const [issues, setIssues] = useState([]);

  const getToken = () => localStorage.getItem('access_token');

  useEffect(() => {
    fetchDatasets();
  }, []);

  const fetchDatasets = async () => {
    const res = await fetch('http://localhost:8000/upload/datasets', {
      headers: { Authorization: `Bearer ${getToken()}` }
    });
    const data = await res.json();
    setDatasets(data.datasets || []);
  };

  const analyzeQuality = async (id) => {
    const res = await fetch(`http://localhost:8000/quality/analyze/${id}`, {
      headers: { Authorization: `Bearer ${getToken()}` }
    });

    const data = await res.json();

    if (data.success) {
      setQualityMetrics(data.quality_metrics);
      setMissingValuesData(data.missing_values);
      setSchemaData(data.schema_data);
      setIssues(data.issues);
    }
  };

  useEffect(() => {
    if (selectedDataset) analyzeQuality(selectedDataset);
  }, [selectedDataset]);

  return (
    <div className="p-8 space-y-8">
      <h1 className="text-3xl font-bold">Data Quality Dashboard</h1>

      {/* Dataset Selector */}
      <select
        value={selectedDataset}
        onChange={(e) => setSelectedDataset(e.target.value)}
        className="p-2 border rounded"
      >
        <option value="">Select Dataset</option>
        {datasets.map((d) => (
          <option key={d.id} value={d.id}>
            {d.filename}
          </option>
        ))}
      </select>

      {/* Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {qualityMetrics.map((m, i) => (
          <Card key={i}>
            <CardContent className="pt-6 flex justify-between">
              <div>
                <p>{m.category}</p>
                <p className="text-xl font-bold">{m.value}%</p>
              </div>
              {m.status === 'good' ? (
                <CheckCircle2 className="text-green-500" />
              ) : (
                <AlertCircle className="text-yellow-500" />
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Missing Values */}
      <Card>
        <CardHeader>
          <CardTitle>Missing Values</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={missingValuesData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="field" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="percentage" fill="#6366f1" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Schema */}
      <Card>
        <CardHeader>
          <CardTitle>Schema Validation</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie data={schemaData} dataKey="value" nameKey="name" outerRadius={100}>
                {schemaData.map((entry, index) => (
                  <Cell key={index} fill={index === 0 ? '#22c55e' : '#ef4444'} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>

          {schemaData[1]?.value === 0 && (
            <p className="text-green-400 text-center mt-2">
              ✅ No schema issues detected
            </p>
          )}
        </CardContent>
      </Card>

      {/* Issues */}
      <Card>
        <CardHeader>
          <CardTitle>Detected Issues</CardTitle>
        </CardHeader>
        <CardContent>
          {issues.length === 0 ? (
            <p className="text-green-400">✅ No issues found</p>
          ) : (
            issues.map((issue, i) => (
              <div key={i} className="border p-3 rounded mb-2">
                <p className="font-medium">{issue.type} - {issue.field}</p>
                <p>{issue.count} records affected</p>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}