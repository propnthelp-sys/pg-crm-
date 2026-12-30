'use client';

import * as React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Plus, Building2, Bed, BedDouble, Users, Search } from 'lucide-react';

const buildings = [
  { id: '1', name: 'Block A', code: 'A', floors: 3, rooms: 12, beds: 36, occupied: 28 },
  { id: '2', name: 'Block B', code: 'B', floors: 2, rooms: 8, beds: 24, occupied: 20 },
  { id: '3', name: 'Block C', code: 'C', floors: 2, rooms: 4, beds: 12, occupied: 10 },
];

const rooms = [
  { id: '1', building: 'A', floor: 1, number: '101', sharing: 'Triple', beds: 3, occupied: 3, rent: 12000 },
  { id: '2', building: 'A', floor: 1, number: '102', sharing: 'Double', beds: 2, occupied: 1, rent: 10000 },
  { id: '3', building: 'A', floor: 2, number: '201', sharing: 'Double', beds: 2, occupied: 2, rent: 15000 },
  { id: '4', building: 'B', floor: 1, number: '101', sharing: 'Double', beds: 2, occupied: 2, rent: 15000 },
  { id: '5', building: 'B', floor: 2, number: '201', sharing: 'Single', beds: 1, occupied: 1, rent: 18000 },
];

export default function RoomsPage() {
  return (
    <div className="space-y-6 page-transition">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Rooms & Beds</h1>
          <p className="text-muted-foreground">Manage buildings, floors, rooms and bed allocations</p>
        </div>
        <Button size="sm">
          <Plus className="mr-2 h-4 w-4" />
          Add Room
        </Button>
      </div>

      {/* Building Overview */}
      <div className="grid gap-4 md:grid-cols-3">
        {buildings.map((building) => (
          <Card key={building.id} className="stat-card">
            <CardContent className="p-6">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">{building.name} (Block {building.code})</p>
                  <p className="text-3xl font-bold">{building.rooms} Rooms · {building.beds} Beds</p>
                  <p className="text-sm text-muted-foreground">{building.floors} Floors · {building.occupied}/{building.beds} Occupied</p>
                </div>
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Building2 className="h-6 w-6" />
                </div>
              </div>
              <div className="mt-4 h-2 w-full bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary transition-all"
                  style={{ width: `${(building.occupied / building.beds) * 100}%` }}
                />
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {(building.occupied / building.beds * 100).toFixed(1)}% Occupancy
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Tabs for different views */}
      <Tabs defaultValue="rooms" className="space-y-4">
        <TabsList>
          <TabsTrigger value="rooms">Rooms List</TabsTrigger>
          <TabsTrigger value="beds">Bed Grid</TabsTrigger>
          <TabsTrigger value="buildings">Buildings</TabsTrigger>
        </TabsList>

        <TabsContent value="rooms">
          <Card>
            <CardContent className="p-0">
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
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rooms.map((room) => (
                    <TableRow key={room.id} className="table-row-hover">
                      <TableCell className="font-mono font-medium">{room.number}</TableCell>
                      <TableCell>Block {room.building}</TableCell>
                      <TableCell>{room.floor}</TableCell>
                      <TableCell>
                        <Badge variant="secondary">{room.sharing}</Badge>
                      </TableCell>
                      <TableCell>{room.beds}</TableCell>
                      <TableCell>{room.occupied}</TableCell>
                      <TableCell>₹{room.rent.toLocaleString()}</TableCell>
                      <TableCell>
                        <Badge variant={room.occupied === room.beds ? 'destructive' : room.occupied > 0 ? 'warning' : 'success'}>
                          {room.occupied === room.beds ? 'Full' : room.occupied > 0 ? 'Partial' : 'Available'}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="beds">
          <Card>
            <CardHeader>
              <CardTitle>Bed Allocation Grid</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {rooms.map((room) => (
                  <Card key={room.id} className="p-4">
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="font-semibold">Room {room.number} (Block {room.building})</h4>
                      <Badge variant={room.occupied === room.beds ? 'destructive' : 'success'}>
                        {room.occupied}/{room.beds}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {Array.from({ length: room.beds }, (_, i) => i + 1).map((bedNum) => (
                        <div
                          key={bedNum}
                          className={`flex h-10 w-10 items-center justify-center rounded-lg border-2 text-sm font-medium ${
                            bedNum <= room.occupied
                              ? 'border-primary bg-primary/10 text-primary'
                              : 'border-muted bg-muted/50 text-muted-foreground'
                          }`}
                        >
                          {bedNum}
                        </div>
                      ))}
                    </div>
                  </Card>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="buildings">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Building</TableHead>
                    <TableHead>Code</TableHead>
                    <TableHead>Floors</TableHead>
                    <TableHead>Rooms</TableHead>
                    <TableHead>Total Beds</TableHead>
                    <TableHead>Occupied</TableHead>
                    <TableHead>Occupancy</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {buildings.map((building) => (
                    <TableRow key={building.id} className="table-row-hover">
                      <TableCell className="font-medium">{building.name}</TableCell>
                      <TableCell className="font-mono">{building.code}</TableCell>
                      <TableCell>{building.floors}</TableCell>
                      <TableCell>{building.rooms}</TableCell>
                      <TableCell>{building.beds}</TableCell>
                      <TableCell>{building.occupied}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                            <div
                              className="h-full bg-primary transition-all"
                              style={{ width: `${(building.occupied / building.beds) * 100}%` }}
                            />
                          </div>
                          <span className="text-sm font-medium w-16">
                            {(building.occupied / building.beds * 100).toFixed(1)}%
                          </span>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

// Import Table components
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';