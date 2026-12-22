import { useEffect, useMemo, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Loader2, Search, Users, Wrench } from 'lucide-react';
import {
  TechnicianAssignmentInput,
  useDistributeTechnicians,
  UserWithRole,
} from '@/hooks/useUsers';

type SupportCategoryValue = 'it_support' | 'sap' | 'general' | 'unassigned';

interface DistributeTechniciansDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  users: UserWithRole[];
}

const TEAM_LABELS: { value: 'it_support' | 'sap' | 'general'; label: string; badgeClass: string }[] = [
  { value: 'it_support', label: 'IT Support', badgeClass: 'bg-[#11adc4]/10 text-[#0f5766] dark:text-[#38d8ef] border-[#11adc4]/30' },
  { value: 'sap', label: 'System & ERP', badgeClass: 'bg-violet-500/10 text-violet-700 dark:text-violet-300 border-violet-500/30' },
  { value: 'general', label: 'General / Facility', badgeClass: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30' },
];

/** Super Admin dialog to distribute registered technicians (and optionally promote registered staff) across manager teams. */
export function DistributeTechniciansDialog({
  open,
  onOpenChange,
  users,
}: DistributeTechniciansDialogProps) {
  const distributeMutation = useDistributeTechnicians();
  const [search, setSearch] = useState('');
  const [includeRequesters, setIncludeRequesters] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, SupportCategoryValue>>({});

  useEffect(() => {
    if (open) {
      setDrafts({});
      setSearch('');
    }
  }, [open]);

  const managersByTeam = useMemo(() => {
    const map: Record<'it_support' | 'sap' | 'general', string[]> = {
      it_support: [],
      sap: [],
      general: [],
    };
    users
      .filter((u) => u.role === 'admin' && u.status !== 'rejected')
      .forEach((m) => {
        const cat = (m.support_category || 'it_support') as 'it_support' | 'sap' | 'general';
        if (map[cat]) {
          map[cat].push(m.name);
        }
      });
    return map;
  }, [users]);

  const candidateUsers = useMemo(() => {
    return users.filter((u) => {
      if (u.status === 'rejected') return false;
      if (u.role === 'technician') return true;
      if (includeRequesters && u.role === 'requester') return true;
      return false;
    });
  }, [users, includeRequesters]);

  const filteredCandidates = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return candidateUsers;
    return candidateUsers.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.department || '').toLowerCase().includes(q)
    );
  }, [candidateUsers, search]);

  const getEffectiveCategory = (u: UserWithRole): SupportCategoryValue => {
    if (drafts[u.id] !== undefined) return drafts[u.id];
    const cat = u.support_category;
    if (cat === 'it_support' || cat === 'sap' || cat === 'general') return cat;
    return 'unassigned';
  };

  const teamCounts = useMemo(() => {
    const counts = { it_support: 0, sap: 0, general: 0, unassigned: 0 };
    users
      .filter((u) => u.role === 'technician' && u.status !== 'rejected')
      .forEach((u) => {
        const eff = getEffectiveCategory(u);
        counts[eff]++;
      });
    // Also count requesters that are being promoted in drafts
    if (includeRequesters) {
      users
        .filter((u) => u.role === 'requester' && drafts[u.id] && drafts[u.id] !== 'unassigned')
        .forEach((u) => {
          counts[drafts[u.id]]++;
        });
    }
    return counts;
  }, [users, drafts, includeRequesters]);

  const pendingChanges = useMemo(() => {
    const list: TechnicianAssignmentInput[] = [];
    for (const u of candidateUsers) {
      const draft = drafts[u.id];
      if (draft === undefined) continue;
      const original: SupportCategoryValue =
        u.support_category === 'it_support' || u.support_category === 'sap' || u.support_category === 'general'
          ? u.support_category
          : 'unassigned';

      if (u.role === 'requester') {
        if (draft !== 'unassigned') {
          list.push({
            profile_id: u.id,
            support_category: draft,
            promote_to_technician: true,
          });
        }
      } else if (draft !== original) {
        list.push({
          profile_id: u.id,
          support_category: draft === 'unassigned' ? null : draft,
        });
      }
    }
    return list;
  }, [candidateUsers, drafts]);

  const handleSave = async () => {
    if (pendingChanges.length === 0) {
      onOpenChange(false);
      return;
    }
    await distributeMutation.mutateAsync(pendingChanges);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[88vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Wrench className="h-5 w-5 text-primary" />
            Distribute Technicians to Managers
          </DialogTitle>
          <DialogDescription>
            Assign registered technicians to IT Support, System &amp; ERP, or General / Facility managers.
            Unassigned technicians are hidden from managers until assigned.
          </DialogDescription>
        </DialogHeader>

        {/* Team Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {TEAM_LABELS.map((team) => (
            <div key={team.value} className="rounded-lg border bg-muted/30 p-2.5 space-y-1">
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-semibold truncate">{team.label}</span>
                <Badge variant="outline" className={team.badgeClass}>
                  {teamCounts[team.value]}
                </Badge>
              </div>
              <p className="text-[11px] text-muted-foreground truncate">
                {managersByTeam[team.value].length > 0
                  ? `Mgr: ${managersByTeam[team.value].join(', ')}`
                  : 'No manager assigned'}
              </p>
            </div>
          ))}
          <div className="rounded-lg border bg-amber-500/5 border-amber-500/25 p-2.5 space-y-1">
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">Unassigned</span>
              <Badge variant="outline" className="bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30">
                {teamCounts.unassigned}
              </Badge>
            </div>
            <p className="text-[11px] text-muted-foreground truncate">Awaiting distribution</p>
          </div>
        </div>

        {/* Search & Toggle */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search technicians or registered users..."
              className="pl-9 h-9 text-sm"
            />
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Switch
              id="include-requesters"
              checked={includeRequesters}
              onCheckedChange={setIncludeRequesters}
            />
            <Label htmlFor="include-requesters" className="text-xs cursor-pointer flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-muted-foreground" />
              Include registered staff (promote &amp; assign)
            </Label>
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto border rounded-lg divide-y min-h-[220px] max-h-[380px]">
          {filteredCandidates.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center text-muted-foreground px-4">
              <Wrench className="h-8 w-8 opacity-30 mb-2" />
              <p className="text-sm font-medium">No matching technicians found</p>
              {!includeRequesters && (
                <p className="text-xs mt-1">
                  Toggle &ldquo;Include registered staff&rdquo; above to promote registered users to technicians.
                </p>
              )}
            </div>
          ) : (
            filteredCandidates.map((u) => {
              const eff = getEffectiveCategory(u);
              const isChanged = drafts[u.id] !== undefined && (
                u.role === 'requester' ? drafts[u.id] !== 'unassigned' : drafts[u.id] !== (u.support_category || 'unassigned')
              );

              return (
                <div
                  key={u.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 py-3 hover:bg-muted/30"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-sm truncate">{u.name}</span>
                      <Badge variant="outline" className="text-[10px] capitalize">
                        {u.role === 'requester' ? 'Registered Staff' : 'Technician'}
                      </Badge>
                      {u.status === 'pending' && (
                        <Badge variant="outline" className="text-[10px] bg-amber-500/10 text-amber-700 border-amber-500/30">
                          Pending Approval
                        </Badge>
                      )}
                      {isChanged && (
                        <Badge className="text-[10px] bg-primary/15 text-primary border-0">
                          Modified
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground truncate">
                      {u.email}{u.department ? ` · ${u.department}` : ''}
                    </p>
                  </div>

                  <Select
                    value={eff}
                    onValueChange={(val: SupportCategoryValue) =>
                      setDrafts((prev) => ({ ...prev, [u.id]: val }))
                    }
                  >
                    <SelectTrigger className="w-full sm:w-[210px] h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unassigned">— Unassigned Pool —</SelectItem>
                      <SelectItem value="it_support">🖥️ IT Support Manager</SelectItem>
                      <SelectItem value="sap">⚙️ System &amp; ERP Manager</SelectItem>
                      <SelectItem value="general">🏢 Facility / General Manager</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              );
            })
          )}
        </div>

        <DialogFooter className="gap-2 pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={pendingChanges.length === 0 || distributeMutation.isPending}
          >
            {distributeMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                Saving...
              </>
            ) : (
              `Save Distribution${pendingChanges.length > 0 ? ` (${pendingChanges.length})` : ''}`
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
