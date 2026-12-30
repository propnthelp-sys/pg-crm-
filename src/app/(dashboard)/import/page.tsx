'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { toast } from '@/hooks/use-toast';
import { validateImportData, executeImport, downloadImportTemplate } from '@/actions/import';
import { Upload, Download, FileText, AlertCircle, CheckCircle, XCircle, Loader2, Eye } from 'lucide-react';

const stepLabels = ['Upload', 'Review', 'Import'];

export default function ImportPage() {
  const [step, setStep] = React.useState(0);
  const [file, setFile] = React.useState<File | null>(null);
  const [previewData, setPreviewData] = React.useState<any[]>([]);
  const [results, setResults] = React.useState<{
    success: Array<{ row: number; tenant_number: string; message: string }>;
    errors: Array<{ row: number; field?: string; message: string; data?: Record<string, unknown> }>;
    duplicates: Array<{ row: number; phone: string; existing_tenant_number: string }>;
  } | null>(null);
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [importResult, setImportResult] = React.useState<{
    success: number;
    failed: number;
    errors: string[];
  } | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    if (!['.csv', '.xlsx', '.xls'].some(ext => selectedFile.name.endsWith(ext))) {
      toast({ title: 'Invalid file', description: 'Please upload a CSV or Excel file', variant: 'destructive' });
      return;
    }

    setFile(selectedFile);
    setResults(null);
    setPreviewData([]);
    setImportResult(null);
  };

  const handleValidate = async () => {
    if (!file) {
      toast({ title: 'No file', description: 'Please select a file first', variant: 'destructive' });
      return;
    }

    setIsProcessing(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const result = await validateImportData(fd);
      
      if (result.error) {
        toast({ title: 'Validation failed', description: result.error, variant: 'destructive' });
      } else if (result.results) {
        setResults(result.results);
        setPreviewData(result.results.preview || []);
        setStep(1);
        toast({ title: 'Validation complete', description: `${result.results.success.length} valid, ${result.results.errors.length} errors, ${result.results.duplicates.length} duplicates` });
      }
    } catch {
      toast({ title: 'Error', description: 'Failed to validate file', variant: 'destructive' });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleImport = async () => {
    if (previewData.length === 0) {
      toast({ title: 'No data', description: 'No valid data to import', variant: 'destructive' });
      return;
    }

    setIsProcessing(true);
    try {
      const fd = new FormData();
      fd.append('preview', JSON.stringify(previewData));
      const result = await executeImport(fd);
      
      if (result.error) {
        toast({ title: 'Import failed', description: result.error, variant: 'destructive' });
      } else {
        setImportResult({
          success: result.imported,
          failed: result.failed,
          errors: result.errors,
        });
        setStep(2);
        toast({ title: 'Import complete', description: `${result.imported} tenants imported, ${result.failed} failed` });
      }
    } catch {
      toast({ title: 'Error', description: 'Failed to import data', variant: 'destructive' });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownloadTemplate = async () => {
    const result = await downloadImportTemplate();
    if (result.csv) {
      const blob = new Blob([result.csv], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = result.filename;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  const getStepStatus = (stepIndex: number) => {
    if (stepIndex < step) return 'completed';
    if (stepIndex === step) return 'active';
    return 'pending';
  };

  return (
    <div className="space-y-6 page-transition">
      {/* Progress Steps */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            {stepLabels.map((label, index) => (
              <React.Fragment key={label}>
                <div className="flex flex-col items-center">
                  <div className={`relative flex h-10 w-10 items-center justify-center rounded-full text-sm font-medium transition-all ${
                    getStepStatus(index) === 'completed' 
                      ? 'bg-green-600 text-white' 
                      : getStepStatus(index) === 'active' 
                        ? 'bg-primary text-primary-foreground border-2 border-primary' 
                        : 'bg-muted text-muted-foreground'
                  }`}>
                    {getStepStatus(index) === 'completed' ? (
                      <CheckCircle className="h-5 w-5" />
                    ) : (
                      <span>{index + 1}</span>
                    )}
                  </div>
                  <span className={`mt-1 text-xs font-medium ${getStepStatus(index) !== 'pending' ? 'text-foreground' : 'text-muted-foreground'}`}>
                    {label}
                  </span>
                </div>
                {index < stepLabels.length - 1 && (
                  <div className={`flex-1 h-1 mx-2 rounded ${getStepStatus(index) === 'completed' ? 'bg-green-600' : 'bg-muted'}`} />
                )}
              </React.Fragment>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Step 1: Upload */}
      {step === 0 && (
        <Card className="max-w-2xl mx-auto">
          <CardHeader className="text-center">
            <CardTitle>Upload Tenant Data</CardTitle>
            <CardDescription>Upload a CSV or Excel file with tenant information</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div
              className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
                file ? 'border-primary bg-primary/5' : 'border-muted'
              }`}
              onDragOver={e => e.preventDefault()}
              onDrop={e => {
                e.preventDefault();
                const droppedFile = e.dataTransfer.files[0];
                if (droppedFile) {
                  const input = document.createElement('input');
                  input.type = 'file';
                  input.files = e.dataTransfer.files;
                  handleFileChange({ target: input } as any);
                }
              }}
            >
              <input
                type="file"
                id="file-upload"
                accept=".csv,.xlsx,.xls"
                onChange={handleFileChange}
                className="hidden"
                disabled={isProcessing}
              />
              <label htmlFor="file-upload" className="cursor-pointer">
                {file ? (
                  <div className="flex flex-col items-center gap-2">
                    <FileText className="h-12 w-12 text-primary" />
                    <p className="font-medium">{file.name}</p>
                    <p className="text-sm text-muted-foreground">{(file.size / 1024).toFixed(1)} KB</p>
                    <Button variant="ghost" size="sm" onClick={() => setFile(null)}>
                      Remove
                    </Button>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-3">
                    <Upload className="h-12 w-12 text-muted-foreground" />
                    <p className="font-medium">Drag & drop your file here</p>
                    <p className="text-sm text-muted-foreground">or click to browse</p>
                    <p className="text-xs text-muted-foreground">CSV, XLSX, XLS (max 5MB)</p>
                  </div>
                )}
              </label>
            </div>

            <Button 
              className="w-full" 
              size="lg" 
              onClick={handleValidate} 
              disabled={!file || isProcessing}
              loading={isProcessing}
            >
              <Eye className="mr-2 h-4 w-4" />
              Validate & Preview
            </Button>

            <Separator />
            <div className="text-center">
              <Button variant="outline" onClick={handleDownloadTemplate}>
                <Download className="mr-2 h-4 w-4" />
                Download Template
              </Button>
              <p className="text-xs text-muted-foreground mt-2">
                Download a sample CSV template with all required columns
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 2: Review */}
      {step === 1 && (
        <div className="space-y-6 max-w-5xl mx-auto">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Review Import Data</CardTitle>
                <CardDescription>
                  {results?.success.length || 0} valid records ready to import
                  {results?.errors.length && <span className="ml-2 text-destructive">· {results.errors.length} errors</span>}
                  {results?.duplicates.length && <span className="ml-2 text-yellow-600">· {results.duplicates.length} duplicates</span>}
                </CardDescription>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setStep(0)}>
                  <Upload className="mr-2 h-4 w-4" />
                  Change File
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {results?.errors.length > 0 && (
                <div className="mb-4 p-4 bg-destructive/10 border border-destructive/20 rounded-lg">
                  <h4 className="font-medium text-destructive mb-2 flex items-center gap-2">
                    <AlertCircle className="h-4 w-4" />
                    Validation Errors ({results.errors.length})
                  </h4>
                  <div className="max-h-40 overflow-y-auto space-y-1 text-sm">
                    {results.errors.slice(0, 10).map((err, i) => (
                      <div key={i} className="text-destructive/80">
                        Row {err.row}: {err.message} {err.field && `(${err.field})`}
                      </div>
                    ))}
                    {results.errors.length > 10 && (
                      <p className="text-destructive/60">... and {results.errors.length - 10} more errors</p>
                    )}
                  </div>
                </div>
              )}

              {results?.duplicates.length > 0 && (
                <div className="mb-4 p-4 bg-yellow-100 border border-yellow-200 rounded-lg">
                  <h4 className="font-medium text-yellow-800 mb-2 flex items-center gap-2">
                    <AlertCircle className="h-4 w-4" />
                    Duplicate Phones ({results.duplicates.length})
                  </h4>
                  <div className="max-h-40 overflow-y-auto space-y-1 text-sm">
                    {results.duplicates.slice(0, 10).map((dup, i) => (
                      <div key={i} className="text-yellow-700">
                        Row {dup.row}: {dup.phone} (exists as {dup.existing_tenant_number})
                      </div>
                    ))}
                    {results.duplicates.length > 10 && (
                      <p className="text-yellow-600">... and {results.duplicates.length - 10} more duplicates</p>
                    )}
                  </div>
                </div>
              )}

              {previewData.length > 0 && (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Row</TableHead>
                        <TableHead>Tenant #</TableHead>
                        <TableHead>Name</TableHead>
                        <TableHead>Phone</TableHead>
                        <TableHead>Joining Date</TableHead>
                        <TableHead>Room/Bed</TableHead>
                        <TableHead>Rent</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {previewData.slice(0, 50).map((row, i) => (
                        <TableRow key={i}>
                          <TableCell>{results?.success[i]?.row || i + 2}</TableCell>
                          <TableCell className="font-mono">{row.tenant_number}</TableCell>
                          <TableCell className="font-medium">{row.full_name}</TableCell>
                          <TableCell>{row.phone}</TableCell>
                          <TableCell>{row.joining_date}</TableCell>
                          <TableCell>
                            {row.room_number ? `${row.building_code || ''}-${row.floor_number || ''}-${row.room_number}` : 'Not assigned'}
                            {row.bed_number && <span className="ml-1">· Bed {row.bed_number}</span>}
                          </TableCell>
                          <TableCell>₹{Number(row.monthly_rent).toLocaleString()}</TableCell>
                          <TableCell>
                            <Badge variant={
                              row.status === 'active' ? 'success' :
                              row.status === 'inactive' ? 'secondary' : 'destructive'
                            }>
                              {row.status}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  {previewData.length > 50 && (
                    <p className="text-center text-sm text-muted-foreground mt-2">
                      Showing 50 of {previewData.length} records
                    </p>
                  )}
                </div>
              )}
            </CardContent>
            <CardFooter className="flex justify-between">
              <Button variant="outline" onClick={() => setStep(0)}>Back</Button>
              <Button onClick={handleImport} disabled={previewData.length === 0} loading={isProcessing}>
                <CheckCircle className="mr-2 h-4 w-4" />
                Import {previewData.length} Tenants
              </Button>
            </CardFooter>
          </Card>
        </div>
      )}

      {/* Step 3: Result */}
      {step === 2 && importResult && (
        <div className="max-w-2xl mx-auto">
          <Card className={importResult.failed > 0 ? 'border-yellow-500/30 bg-yellow-50/50' : 'border-green-500/30 bg-green-50/50'}>
            <CardHeader className="text-center">
              <div className={`mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full ${
                importResult.failed > 0 ? 'bg-yellow-100 text-yellow-600' : 'bg-green-100 text-green-600'
              }`}>
                {importResult.failed > 0 ? (
                  <AlertCircle className="h-8 w-8" />
                ) : (
                  <CheckCircle className="h-8 w-8" />
                )}
              </div>
              <CardTitle>{importResult.failed > 0 ? 'Import Completed with Errors' : 'Import Successful!'}</CardTitle>
              <CardDescription>
                {importResult.success} tenants imported successfully
                {importResult.failed > 0 && <span className="ml-2 text-destructive">· {importResult.failed} failed</span>}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="p-4 rounded-lg bg-green-50 border border-green-200">
                  <p className="text-3xl font-bold text-green-600">{importResult.success}</p>
                  <p className="text-sm text-green-800">Successfully Imported</p>
                </div>
                {importResult.failed > 0 && (
                  <div className="p-4 rounded-lg bg-destructive-50 border border-destructive-200">
                    <p className="text-3xl font-bold text-destructive">{importResult.failed}</p>
                    <p className="text-sm text-destructive">Failed to Import</p>
                  </div>
                )}
              </div>

              {importResult.errors.length > 0 && (
                <div className="p-4 rounded-lg bg-destructive-50 border border-destructive-200">
                  <h4 className="font-medium text-destructive mb-2 flex items-center gap-2">
                    <XCircle className="h-4 w-4" />
                    Errors
                  </h4>
                  <ul className="space-y-1 text-sm text-destructive/80 max-h-40 overflow-y-auto">
                    {importResult.errors.slice(0, 10).map((err, i) => (
                      <li key={i} className="flex items-center gap-2">
                        <XCircle className="h-3 w-3 flex-shrink-0" />
                        {err}
                      </li>
                    ))}
                    {importResult.errors.length > 10 && (
                      <li className="text-destructive/60">... and {importResult.errors.length - 10} more errors</li>
                    )}
                  </ul>
                </div>
              )}

              <div className="flex gap-2 justify-center pt-4">
                <Button variant="outline" onClick={() => { setStep(0); setFile(null); setImportResult(null); }}>
                  Import More
                </Button>
                <Button onClick={() => window.location.href = '/dashboard/tenants'}>
                  View Tenants
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}