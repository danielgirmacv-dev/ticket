import { ExternalLink, PlayCircle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { getDemoVideoForRole } from '@/lib/tutorials';

interface DemoVideoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Modal dialog embedding the YouTube system demonstration video for the current user role. */
export function DemoVideoDialog({ open, onOpenChange }: DemoVideoDialogProps) {
  const { role } = useAuth();
  const video = getDemoVideoForRole(role);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl p-0 overflow-hidden">
        <DialogHeader className="px-6 pt-6 pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pr-6">
            <div>
              <DialogTitle className="flex items-center gap-2 text-lg">
                <PlayCircle className="h-5 w-5 text-primary shrink-0" />
                {video.title}
              </DialogTitle>
              <DialogDescription className="mt-1">
                {video.description}
              </DialogDescription>
            </div>
            <Button variant="outline" size="sm" asChild className="shrink-0 self-start sm:self-auto gap-1.5">
              <a href={video.youtubeUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-3.5 w-3.5" />
                Open on YouTube
              </a>
            </Button>
          </div>
        </DialogHeader>

        <div className="px-6 pb-6">
          <div className="aspect-video w-full overflow-hidden rounded-xl border bg-black shadow-inner">
            {open && (
              <iframe
                className="h-full w-full"
                src={video.embedUrl}
                title={video.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
