'use client';

import * as React from 'react';
import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { toast } from '@/hooks/use-toast';
import { getWorkspace, updateWorkspaceSettings } from '@/actions/workspace';
import { 
  HardDrive, 
  Link2, 
  Unlink, 
  RefreshCw, 
  FolderOpen, 
  Upload, 
  Download, 
  Shield, 
  AlertCircle, 
  CheckCircle,
  ExternalLink,
  Settings,
} from 'lucide-react';

const GoogleDriveIconComponent = () => (
  <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6" aria-hidden="true">
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z" fill="#4285F4" />
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z" fill="#34A853" />
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z" fill="#FBBC05" />
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z" fill="#EA4335" />
  </svg>
);

export default function GoogleDrivePage() {
  const [workspace, setWorkspace] = useState<any>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [autoUpload, setAutoUpload] = React.useState(true);
  const [folderPath, setFolderPath] = React.useState('PG MANAGEMENT');
  const [folderStats, setFolderStats] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadWorkspace();
  }, []);

  const loadWorkspace = async () => {
    try {
      setIsLoading(true);
      const result = await getWorkspace();
      if (result.workspace) {
        setWorkspace(result.workspace);
        setIsConnected(result.workspace.google_drive_connected || false);
        if (result.workspace.settings) {
          setAutoUpload(result.workspace.settings.auto_upload_documents !== false);
          setFolderPath(result.workspace.settings.drive_folder_name || 'PG MANAGEMENT');
        }
        if (result.workspace.google_drive_connected) {
          loadFolderStats();
        }
      }
    } catch (err) {
      console.error('Failed to load workspace:', err);
      setError('Failed to load workspace');
    } finally {
      setIsLoading(false);
    }
  };

  const loadFolderStats = async () => {
    if (!workspace?.google_drive_folder_id) return;
    try {
      const response = await fetch(`/api/google-drive/folders?folder_id=${workspace.google_drive_folder_id}`);
      if (response.ok) {
        const data = await response.json();
        setFolderStats(data.folders || []);
      }
    } catch {
      console.error('Failed to load folder stats');
    }
  };

  const handleConnect = () => {
    if (!workspace?.slug) return;
    setIsConnecting(true);
    window.location.href = `/api/auth/google?action=connect&workspace=${workspace.slug}`;
  };

  const handleDisconnect = async () => {
    if (!workspace?.slug) return;
    if (!confirm('Disconnect Google Drive? Documents will no longer sync automatically.')) return;
    
    try {
      const response = await fetch(`/api/auth/google?action=disconnect&workspace=${workspace.slug}`, {
        method: 'GET',
      });
      if (response.ok) {
        setIsConnected(false);
        setFolderStats([]);
        toast({ title: 'Disconnected', description: 'Google Drive has been disconnected.' });
        loadWorkspace();
      } else {
        const error = await response.json();
        toast({ title: 'Error', description: error.error || 'Failed to disconnect', variant: 'destructive' });
      }
    } catch {
      toast({ title: 'Error', description: 'Failed to disconnect', variant: 'destructive' });
    }
  };

  const handleAutoUploadToggle = async (checked: boolean) => {
    setAutoUpload(checked);
    try {
      await updateWorkspaceSettings({ auto_upload_documents: checked });
    } catch {
      setAutoUpload(!checked);
      toast({ title: 'Error', description: 'Failed to update setting', variant: 'destructive' });
    }
  };

  const handleFolderPathChange = async (value: string) => {
    setFolderPath(value);
    try {
      await updateWorkspaceSettings({ drive_folder_name: value });
    } catch {
      setFolderPath(folderPath);
      toast({ title: 'Error', description: 'Failed to update folder name', variant: 'destructive' });
    }
  };

  const handleSyncNow = async () => {
    if (!workspace?.google_drive_folder_id) return;
    try {
      toast({ title: 'Syncing...', description: 'Synchronizing documents with Google Drive' });
      const response = await fetch(`/api/google-drive/sync?folder_id=${workspace.google_drive_folder_id}`, {
        method: 'POST',
      });
      if (response.ok) {
        await loadFolderStats();
        toast({ title: 'Synced', description: 'Documents synchronized with Google Drive' });
      } else {
        toast({ title: 'Error', description: 'Sync failed', variant: 'destructive' });
      }
    } catch {
      toast({ title: 'Error', description: 'Sync failed', variant: 'destructive' });
    }
  };

  const handleOpenDriveFolder = () => {
    if (workspace?.google_drive_folder_id) {
      window.open(`https://drive.google.com/drive/folders/${workspace.google_drive_folder_id}`, '_blank');
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6 page-transition">
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
        </div>
      </div>
    );
  }

  if (!workspace) {
    return (
      <div className="space-y-6 page-transition">
        <Card>
          <CardContent className="text-center py-12">
            <AlertCircle className="h-12 w-12 mx-auto text-destructive/50 mb-4" />
            <h3 className="text-lg font-semibold mb-2">Unable to load workspace</h3>
            <p className="text-muted-foreground">Please try refreshing the page</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 page-transition">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <GoogleDriveIconComponent />
          </div>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Google Drive Integration</h1>
            <p className="text-muted-foreground">Connect your Google Drive for automatic document storage</p>
          </div>
        </div>

        {/* Connection Status */}
        <Card className={isConnected ? 'border-green-500/30 bg-green-50/50' : ''}>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <HardDrive className="h-6 w-6" />
                </div>
                <div>
                  <CardTitle className="text-lg">Google Drive Connection</CardTitle>
                  <CardDescription>
                    {isConnected ? 'Connected and syncing automatically' : 'Not connected - documents stored locally only'}
                  </CardDescription>
                </div>
              </div>
              {isConnected ? (
                <div className="flex items-center gap-2">
                  <Badge variant="success" className="gap-1">
                    <CheckCircle className="h-3 w-3" />
                    Connected
                  </Badge>
                  <Button variant="outline" size="sm" onClick={handleDisconnect} disabled={isConnected && workspace?.google_drive_folder_id}>
                    <Unlink className="mr-2 h-4 w-4" />
                    Disconnect
                  </Button>
                  <Button variant="outline" size="sm" onClick={handleSyncNow}>
                    <RefreshCw className="mr-2 h-4 w-4" />
                    Sync Now
                  </Button>
                  <Button variant="outline" size="sm" onClick={handleOpenDriveFolder}>
                    <ExternalLink className="mr-2 h-4 w-4" />
                    Open in Drive
                  </Button>
                </div>
              ) : (
                <Button size="lg" onClick={handleConnect} disabled={isConnecting}>
                  <GoogleDriveIconComponent className="mr-2 h-5 w-5" />
                  {isConnecting ? 'Connecting...' : 'Connect Google Drive'}
                </Button>
              )}
            </div>
          </CardHeader>
          
          {isConnected && (
            <CardContent className="space-y-6">
              <Separator />
              
              {/* Sync Settings */}
              <div className="space-y-4">
                <h3 className="font-semibold">Sync Settings</h3>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="flex items-center justify-between p-4 rounded-lg bg-muted/50">
                    <div>
                      <Label>Auto Upload Documents</Label>
                      <p className="text-sm text-muted-foreground">Automatically upload tenant photos and documents</p>
                    </div>
                    <Switch checked={autoUpload} onCheckedChange={handleAutoUploadToggle} />
                  </div>
                  <div className="flex items-center justify-between p-4 rounded-lg bg-muted/50">
                    <div>
                      <Label>Folder Structure</Label>
                      <p className="text-sm text-muted-foreground">Root folder name in your Drive</p>
                    </div>
                    <Input value={folderPath} onChange={(e) => handleFolderPathChange(e.target.value)} className="w-64" />
                  </div>
                </div>
              </div>

              {/* Folder Structure */}
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold">Drive Folder Structure</h3>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={loadFolderStats} disabled={isLoading}>
                      <RefreshCw className="mr-2 h-4 w-4" />
                      Refresh
                    </Button>
                    <Button variant="outline" size="sm" onClick={handleOpenDriveFolder}>
                      <ExternalLink className="mr-2 h-4 w-4" />
                      Open in Drive
                    </Button>
                  </div>
                </div>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                  {folderStats.length > 0 ? (
                    folderStats.map((folder: any) => (
                      <Card key={folder.id} className="p-4 text-center">
                        <FolderOpen className="h-10 w-10 mx-auto text-primary mb-2" />
                        <p className="font-medium">{folder.name}</p>
                        <p className="text-sm text-muted-foreground">{folder.count} files</p>
                        <p className="text-xs text-muted-foreground">Updated {folder.updated ? new Date(folder.updated).toLocaleDateString() : 'N/A'}</p>
                      </Card>
                    ))
                  ) : (
                    [
                      { name: 'ACTIVE TENANTS', type: 'folder', count: 0, updated: 'N/A' },
                      { name: 'FORMER TENANTS', type: 'folder', count: 0, updated: 'N/A' },
                      { name: 'DAILY GUESTS', type: 'folder', count: 0, updated: 'N/A' },
                      { name: 'PAYMENT RECEIPTS', type: 'folder', count: 0, updated: 'N/A' },
                    ].map((folder) => (
                      <Card key={folder.name} className="p-4 text-center opacity-50">
                        <FolderOpen className="h-10 w-10 mx-auto text-primary mb-2" />
                        <p className="font-medium">{folder.name}</p>
                        <p className="text-sm text-muted-foreground">{folder.count} files</p>
                        <p className="text-xs text-muted-foreground">Not yet created</p>
                      </Card>
                    ))
                  )}
                </div>
              </div>

              {/* Permissions Info */}
              <div className="p-4 rounded-lg bg-blue-50 border border-blue-200">
                <div className="flex items-start gap-3">
                  <Shield className="h-5 w-5 text-blue-600 mt-0.5" />
                  <div>
                    <h4 className="font-medium text-blue-900">Required Permissions</h4>
                    <p className="text-sm text-blue-800 mt-1">
                      PG-CRM requests the following OAuth scopes:
                    </p>
                    <ul className="text-sm text-blue-700 mt-2 space-y-1 list-disc list-inside">
                      <li>drive.file - Access to files created by this app</li>
                      <li>drive.metadata.readonly - Read folder structure</li>
                    </ul>
                    <p className="text-xs text-blue-600 mt-2">
                      We only access files created by PG-CRM. Your personal files remain private.
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          )}
        </Card>

        {/* Not Connected State */}
        {!isConnected && !isLoading && (
          <Card>
            <CardContent className="pt-6">
              <div className="text-center py-12">
                <GoogleDriveIconComponent className="h-16 w-16 mx-auto text-muted-foreground/50 mb-4" />
                <h3 className="text-lg font-semibold mb-2">Connect Your Google Drive</h3>
                <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                  Connect your Google account to automatically store tenant photos, documents, and payment receipts in your own Google Drive. Each PG owner's data stays in their own Drive account.
                </p>
                <Button size="lg" onClick={handleConnect} disabled={isConnecting}>
                  <GoogleDriveIconComponent className="mr-2 h-5 w-5" />
                  {isConnecting ? 'Connecting...' : 'Connect Google Drive'}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Error Display */}
        {error && (
          <Card className="border-destructive/30 bg-destructive/5">
            <CardContent className="pt-6">
              <div className="flex items-center gap-3 p-4 bg-destructive/10 rounded-lg">
                <AlertCircle className="h-5 w-5 text-destructive" />
                <p className="text-destructive">{error}</p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Benefits */}
        <Card>
          <CardHeader>
            <CardTitle>Why Connect Google Drive?</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-3">
              <div className="p-4 rounded-lg bg-muted/50">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary mb-3">
                  <Shield className="h-5 w-5" />
                </div>
                <h4 className="font-medium mb-1">Privacy First</h4>
                <p className="text-sm text-muted-foreground">Your documents stay in YOUR Google Drive. We never store them on our servers.</p>
              </div>
              <div className="p-4 rounded-lg bg-muted/50">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary mb-3">
                  <Upload className="h-5 w-5" />
                </div>
                <h4 className="font-medium mb-1">Auto Organization</h4>
                <p className="text-sm text-muted-foreground">Automatic folder structure: Active Tenants, Former Tenants, Daily Guests, Receipts.</p>
              </div>
              <div className="p-4 rounded-lg bg-muted/50">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary mb-3">
                  <Download className="h-5 w-5" />
                </div>
                <h4 className="font-medium mb-1">Easy Access</h4>
                <p className="text-sm text-muted-foreground">Access documents from anywhere via Google Drive app or web.</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }
}

const GoogleDriveIconComponent = () => (
  <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6" aria-hidden="true">
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z" fill="#4285F4" />
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z" fill="#34A853" />
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z" fill="#FBBC05" />
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z" fill="#EA4335" />
  </svg>
);