'use client';

import * as React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Building2, Bed, BedDouble, Users, Search, Edit, Trash2, MoreHorizontal } from 'lucide-react';
import { getBuildings, getFloors, getRooms, createBuilding, createFloor, createRoom, deleteBuilding, deleteFloor, deleteRoom, updateBuilding, updateFloor, updateRoom } from '@/actions/room';
import { toast } from '@/hooks/use-toast';

export default function RoomsPage() {
  const [buildings, setBuildings] = React.useState<any[]>([]);
  const [floors, setFloors] = React.useState<any[]>([]);
  const [rooms, setRooms] = React.useState<any[]>([]);
  const [activeTab, setActiveTab] = React.useState<'buildings' | 'floors' | 'rooms'>('rooms');
  const [isLoading, setIsLoading] = React.useState(true);

  // Form states
  const [showBuildingForm, setShowBuildingForm] = React.useState(false);
  const [buildingForm, setBuildingForm] = React.useState({ name: '', code: '', description: '', floors_count: 1 });
  const [showFloorForm, setShowFloorForm] = React.useState(false);
  const [floorForm, setFloorForm] = React.useState({ building_id: '', number: 1, name: '' });
  const [showRoomForm, setShowRoomForm] = React.useState(false);
  const [roomForm, setRoomForm] = React.useState({
    floor_id: '',
    building_id: '',
    number: '',
    name: '',
    sharing_type: 'double',
    custom_beds_count: undefined,
    monthly_rent: 0,
    daily_rate: 0,
    deposit_amount: 0,
    description: '',
    amenities: [] as string[],
  });

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [bResult, fResult, rResult] = await Promise.all([
        getBuildings(),
        getFloors(),
        getRooms(),
      ]);
      if (!bResult.error) setBuildings(bResult.buildings || []);
      if (!fResult.error) setFloors(fResult.floors || []);
      if (!rResult.error) setRooms(rResult.rooms || []);
    } catch {
      toast({ title: 'Error', description: 'Failed to load data', variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  React.useEffect(() => {
    fetchData();
  }, []);

  const handleCreateBuilding = async (e: React.FormEvent) => {
    e.preventDefault();
    const fd = new FormData();
    Object.entries(buildingForm).forEach(([k, v]) => fd.append(k, String(v)));
    const result = await createBuilding(fd);
    if (result.error) toast({ title: 'Error', description: result.error, variant: 'destructive' });
    else { toast({ title: 'Success', description: 'Building created' }); setShowBuildingForm(false); setBuildingForm({ name: '', code: '', description: '', floors_count: 1 }); fetchData(); }
  };

  const handleCreateFloor = async (e: React.FormEvent) => {
    e.preventDefault();
    const fd = new FormData();
    Object.entries(floorForm).forEach(([k, v]) => fd.append(k, String(v)));
    const result = await createFloor(fd);
    if (result.error) toast({ title: 'Error', description: result.error, variant: 'destructive' });
    else { toast({ title: 'Success', description: 'Floor created' }); setShowFloorForm(false); setFloorForm({ building_id: '', number: 1, name: '' }); fetchData(); }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const fd = new FormData();
    Object.entries(roomForm).forEach(([k, v]) => {
      if (k === 'amenities') fd.append(k, JSON.stringify(v));
      else fd.append(k, String(v));
    });
    const result = await createRoom(fd);
    if (result.error) toast({ title: 'Error', description: result.error, variant: 'destructive' });
    else { toast({ title: 'Success', description: 'Room created' }); setShowRoomForm(false); setRoomForm({ floor_id: '', building_id: '', number: '', name: '', sharing_type: 'double', custom_beds_count: undefined, monthly_rent: 0, daily_rate: 0, deposit_amount: 0, description: '', amenities: [] }); fetchData(); }
  };

  const handleDeleteBuilding = async (id: string) => {
    if (!confirm('Delete this building? This will also delete all floors and rooms inside.')) return;
    const result = await deleteBuilding(id);
    if (result.error) toast({ title: 'Error', description: result.error, variant: 'destructive' });
    else { toast({ title: 'Success', description: 'Building deleted' }); fetchData(); }
  };

  const handleDeleteFloor = async (id: string) => {
    if (!confirm('Delete this floor? This will also delete all rooms on this floor.')) return;
    const result = await deleteFloor(id);
    if (result.error) toast({ title: 'Error', description: result.error, variant: 'destructive' });
    else { toast({ title: 'Success', description: 'Floor deleted' }); fetchData(); }
  };

  const handleDeleteRoom = async (id: string) => {
    if (!confirm('Delete this room? All beds will be removed.')) return;
    const result = await deleteRoom(id);
    if (result.error) toast({ title: 'Error', description: result.error, variant: 'destructive' });
    else { toast({ title: 'Success', description: 'Room deleted' }); fetchData(); }
  };

  const getBuildingName = (buildingId: string) => buildings.find(b => b.id === buildingId)?.name || 'Unknown';
  const getFloorName = (floorId: string) => floors.find(f => f.id === floorId)?.name || `Floor ${floors.find(f => f.id === floorId)?.number || ''}`;

  return (
    <div className="space-y-6 page-transition">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Rooms & Beds</h1>
          <p className="text-muted-foreground">Manage buildings, floors, rooms and bed allocations</p>
        </div>
        <div className="flex items-center gap-2">
          {activeTab === 'buildings' && (
            <Button onClick={() => setShowBuildingForm(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add Building
            </Button>
          )}
          {activeTab === 'floors' && (
            <Button onClick={() => setShowFloorForm(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add Floor
            </Button>
          )}
          {activeTab === 'rooms' && (
            <Button onClick={() => setShowRoomForm(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add Room
            </Button>
          )}
        </div>
      </div>

      {/* Building Overview */}
      <div className="grid gap-4 md:grid-cols-3">
        {buildings.map((building) => (
          <Card key={building.id} className="stat-card">
            <CardContent className="p-6">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">{building.name} ({building.code})</p>
                  <p className="text-3xl font-bold">{building.floors?.length || 0} Floors · {building.rooms_count || 0} Rooms</p>
                  <p className="text-sm text-muted-foreground">
                    {building.rooms?.reduce((sum: number, r: any) => sum + (r.beds?.length || 0), 0) || 0} Beds · 
                    {building.rooms?.reduce((sum: number, r: any) => sum + (r.beds?.filter((b: any) => b.is_occupied).length || 0), 0) || 0} Occupied
                  </p>
                </div>
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Building2 className="h-6 w-6" />
                </div>
              </div>
              <div className="mt-4 h-2 w-full bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary transition-all"
                  style={{ width: `${building.rooms?.reduce((sum: number, r: any) => sum + (r.beds?.filter((b: any) => b.is_occupied).length || 0), 0) || 0} / ${building.rooms?.reduce((sum: number, r: any) => sum + (r.beds?.length || 0), 0) || 1} * 100` }}
                />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs defaultValue="rooms" onValueChange={setActiveTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="buildings">Buildings ({buildings.length})</TabsTrigger>
          <TabsTrigger value="floors">Floors ({floors.length})</TabsTrigger>
          <TabsTrigger value="rooms">Rooms ({rooms.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="buildings">
          <Card>
            <CardContent className="p-0">
              {isLoading ? (
                <div className="p-8 text-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto" /></div>
              ) : buildings.length === 0 ? (
                <div className="p-8 text-center">
                  <Building2 className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                  <h3 className="font-medium mb-1">No buildings yet</h3>
                  <p className="text-muted-foreground mb-4">Create your first building to get started</p>
                  <Button onClick={() => setShowBuildingForm(true)}>Add Building</Button>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Code</TableHead>
                      <TableHead>Floors</TableHead>
                      <TableHead>Rooms</TableHead>
                      <TableHead>Beds</TableHead>
                      <TableHead>Occupancy</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {buildings.map((building) => (
                      <TableRow key={building.id} className="table-row-hover">
                        <TableCell className="font-medium">{building.name}</TableCell>
                        <TableCell className="font-mono">{building.code}</TableCell>
                        <TableCell>{building.floors?.length || 0}</TableCell>
                        <TableCell>{building.rooms_count || 0}</TableCell>
                        <TableCell>{building.rooms?.reduce((sum: number, r: any) => sum + (r.beds?.length || 0), 0) || 0}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                              <div className="h-full bg-primary" style={{ width: '75%' }} />
                            </div>
                            <span className="text-sm font-medium w-16">75%</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleDeleteBuilding(building.id)}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="floors">
          <Card>
            <CardContent className="p-0">
              {floors.length === 0 ? (
                <div className="p-8 text-center">
                  <Building2 className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                  <h3 className="font-medium mb-1">No floors yet</h3>
                  <p className="text-muted-foreground mb-4">Add floors to your buildings</p>
                  <Button onClick={() => setShowFloorForm(true)}>Add Floor</Button>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Floor</TableHead>
                      <TableHead>Building</TableHead>
                      <TableHead>Rooms</TableHead>
                      <TableHead>Beds</TableHead>
                      <TableHead>Occupied</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {floors.map((floor) => (
                      <TableRow key={floor.id} className="table-row-hover">
                        <TableCell className="font-medium">{floor.name || `Floor ${floor.number}`}</TableCell>
                        <TableCell>{getBuildingName(floor.building_id)}</TableCell>
                        <TableCell>{floor.rooms_count || 0}</TableCell>
                        <TableCell>{floor.rooms?.reduce((sum: number, r: any) => sum + (r.beds?.length || 0), 0) || 0}</TableCell>
                        <TableCell>{floor.rooms?.reduce((sum: number, r: any) => sum + (r.beds?.filter((b: any) => b.is_occupied).length || 0), 0) || 0}</TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleDeleteFloor(floor.id)}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="rooms">
          <Card>
            <CardContent className="p-0">
              {rooms.length === 0 ? (
                <div className="p-8 text-center">
                  <BedDouble className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                  <h3 className="font-medium mb-1">No rooms yet</h3>
                  <p className="text-muted-foreground mb-4">Create rooms on your floors</p>
                  <Button onClick={() => setShowRoomForm(true)}>Add Room</Button>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Room</TableHead>
                      <TableHead>Building</TableHead>
                      <TableHead>Floor</TableHead>
                      <TableHead>Sharing</TableHead>
                      <TableHead>Beds</TableHead>
                      <TableHead>Occupied</TableHead>
                      <TableHead>Monthly Rent</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rooms.map((room) => (
                      <TableRow key={room.id} className="table-row-hover">
                        <TableCell className="font-mono font-medium">{room.number}</TableCell>
                        <TableCell>{getBuildingName(room.building_id)}</TableCell>
                        <TableCell>{getFloorName(room.floor_id)}</TableCell>
                        <TableCell>
                          <Badge variant="secondary">{room.sharing_type}</Badge>
                        </TableCell>
                        <TableCell>{room.beds?.length || 0}</TableCell>
                        <TableCell>{room.beds?.filter((b: any) => b.is_occupied).length || 0}</TableCell>
                        <TableCell>₹{room.monthly_rent.toLocaleString()}</TableCell>
                        <TableCell>
                          <Badge variant={
                            room.beds?.filter((b: any) => b.is_occupied).length === room.beds?.length ? 'destructive' :
                            room.beds?.filter((b: any) => b.is_occupied).length > 0 ? 'warning' : 'success'
                          }>
                            {room.beds?.filter((b: any) => b.is_occupied).length === room.beds?.length ? 'Full' :
                             room.beds?.filter((b: any) => b.is_occupied).length > 0 ? 'Partial' : 'Available'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleDeleteRoom(room.id)}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Modals */}
      {showBuildingForm && (
        <Dialog open={showBuildingForm} onOpenChange={setShowBuildingForm}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Add Building</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreateBuilding} className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="b-name">Name</Label>
                <Input id="b-name" value={buildingForm.name} onChange={e => setBuildingForm({...buildingForm, name: e.target.value})} placeholder="Block A" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="b-code">Code</Label>
                <Input id="b-code" value={buildingForm.code} onChange={e => setBuildingForm({...buildingForm, code: e.target.value.toUpperCase()})} placeholder="A" maxLength={10} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="b-desc">Description</Label>
                <Input id="b-desc" value={buildingForm.description} onChange={e => setBuildingForm({...buildingForm, description: e.target.value})} placeholder="Optional description" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="b-floors">Number of Floors</Label>
                <Input id="b-floors" type="number" value={buildingForm.floors_count} onChange={e => setBuildingForm({...buildingForm, floors_count: parseInt(e.target.value)})} min={1} max={50} required />
              </div>
              <div className="flex justify-end gap-2 pt-4 border-t">
                <Button type="button" variant="outline" onClick={() => setShowBuildingForm(false)}>Cancel</Button>
                <Button type="submit">Create Building</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}

      {showFloorForm && buildings.length > 0 && (
        <Dialog open={showFloorForm} onOpenChange={setShowFloorForm}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Add Floor</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreateFloor} className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="f-building">Building</Label>
                <Select value={floorForm.building_id} onValueChange={v => setFloorForm({...floorForm, building_id: v})}>
                  <SelectTrigger><SelectValue placeholder="Select building" /></SelectTrigger>
                  <SelectContent>
                    {buildings.map(b => <SelectItem key={b.id} value={b.id}>{b.name} ({b.code})</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="f-number">Floor Number</Label>
                <Input id="f-number" type="number" value={floorForm.number} onChange={e => setFloorForm({...floorForm, number: parseInt(e.target.value)})} min={1} max={100} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="f-name">Floor Name (Optional)</Label>
                <Input id="f-name" value={floorForm.name} onChange={e => setFloorForm({...floorForm, name: e.target.value})} placeholder="e.g., Ground Floor" />
              </div>
              <div className="flex justify-end gap-2 pt-4 border-t">
                <Button type="button" variant="outline" onClick={() => setShowFloorForm(false)}>Cancel</Button>
                <Button type="submit">Create Floor</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}

      {showRoomForm && floors.length > 0 && (
        <Dialog open={showRoomForm} onOpenChange={setShowRoomForm}>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Add Room</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreateRoom} className="space-y-4 py-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="r-floor">Floor</Label>
                  <Select value={roomForm.floor_id} onValueChange={v => setRoomForm({...roomForm, floor_id: v})}>
                    <SelectTrigger><SelectValue placeholder="Select floor" /></SelectTrigger>
                    <SelectContent>
                      {floors.map(f => <SelectItem key={f.id} value={f.id}>{getBuildingName(f.building_id)} - {f.name || `Floor ${f.number}`}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="r-building">Building</Label>
                  <Select value={roomForm.building_id} onValueChange={v => setRoomForm({...roomForm, building_id: v})}>
                    <SelectTrigger><SelectValue placeholder="Select building" /></SelectTrigger>
                    <SelectContent>
                      {buildings.map(b => <SelectItem key={b.id} value={b.id}>{b.name} ({b.code})</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="r-number">Room Number</Label>
                  <Input id="r-number" value={roomForm.number} onChange={e => setRoomForm({...roomForm, number: e.target.value})} placeholder="101" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="r-name">Room Name (Optional)</Label>
                  <Input id="r-name" value={roomForm.name} onChange={e => setRoomForm({...roomForm, name: e.target.value})} placeholder="Deluxe Room" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="r-sharing">Sharing Type</Label>
                  <Select value={roomForm.sharing_type} onValueChange={v => setRoomForm({...roomForm, sharing_type: v, custom_beds_count: v === 'custom' ? 1 : undefined})}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="single">Single (1 bed)</SelectItem>
                      <SelectItem value="double">Double (2 beds)</SelectItem>
                      <SelectItem value="triple">Triple (3 beds)</SelectItem>
                      <SelectItem value="quad">Quad (4 beds)</SelectItem>
                      <SelectItem value="custom">Custom</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {roomForm.sharing_type === 'custom' && (
                  <div className="space-y-2">
                    <Label htmlFor="r-custom-beds">Number of Beds</Label>
                    <Input id="r-custom-beds" type="number" value={roomForm.custom_beds_count || 1} onChange={e => setRoomForm({...roomForm, custom_beds_count: parseInt(e.target.value)})} min={1} max={20} required />
                  </div>
                )}
                <div className="space-y-2">
                  <Label htmlFor="r-rent">Monthly Rent (₹)</Label>
                  <Input id="r-rent" type="number" value={roomForm.monthly_rent} onChange={e => setRoomForm({...roomForm, monthly_rent: parseFloat(e.target.value)})} min={0} step={100} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="r-daily">Daily Rate (₹)</Label>
                  <Input id="r-daily" type="number" value={roomForm.daily_rate} onChange={e => setRoomForm({...roomForm, daily_rate: parseFloat(e.target.value)})} min={0} step={100} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="r-deposit">Security Deposit (₹)</Label>
                  <Input id="r-deposit" type="number" value={roomForm.deposit_amount} onChange={e => setRoomForm({...roomForm, deposit_amount: parseFloat(e.target.value)})} min={0} step={100} />
                </div>
                <div className="md:col-span-2 space-y-2">
                  <Label htmlFor="r-desc">Description</Label>
                  <Input id="r-desc" value={roomForm.description} onChange={e => setRoomForm({...roomForm, description: e.target.value})} placeholder="Optional description" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-4 border-t">
                <Button type="button" variant="outline" onClick={() => setShowRoomForm(false)}>Cancel</Button>
                <Button type="submit">Create Room</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}