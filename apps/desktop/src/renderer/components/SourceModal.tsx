import type { SourceInput } from '@shipcut/shared';
import { useEffect, useRef, useState, type DragEvent as ReactDragEvent } from 'react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  Input,
  Modal,
  ModalFooter,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@shipshitdev/ui';
import { Upload, Video } from 'lucide-react';

type SourceModalProps = {
  open: boolean;
  creating: boolean;
  onClose: () => void;
  onSubmit: (source: SourceInput) => Promise<void>;
};

export function SourceModal({ open, creating, onClose, onSubmit }: SourceModalProps) {
  const [mode, setMode] = useState<'youtube' | 'file'>('youtube');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [filePath, setFilePath] = useState('');
  const urlInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(() => urlInputRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setMode('youtube');
    setYoutubeUrl('');
    setFilePath('');
  }, [open]);

  const canSubmit = mode === 'youtube' ? youtubeUrl.trim().length > 0 : filePath.trim().length > 0;

  const handleFileDrop = (event: ReactDragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const file = event.dataTransfer.files[0] as (File & { path?: string }) | undefined;
    const nextPath = file?.path;
    if (nextPath) {
      setMode('file');
      setFilePath(nextPath);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="New Source" className="max-w-[760px]">
      <div className="space-y-5">
        <div className="text-sm leading-6 text-secondary">
          Feed ShipCut one source and let it build the rest: transcript, narrative sections,
          long-form edit, shorts, captions, and publish handoff.
        </div>

        <Tabs value={mode} onValueChange={(value) => setMode(value as 'youtube' | 'file')}>
          <TabsList>
            <TabsTrigger value="youtube">YouTube URL</TabsTrigger>
            <TabsTrigger value="file">Local File</TabsTrigger>
          </TabsList>

          <TabsContent value="youtube" className="pt-5">
            <div className="space-y-3">
              <Input
                ref={urlInputRef}
                placeholder="https://youtube.com/watch?v=..."
                value={youtubeUrl}
                onChange={(event) => setYoutubeUrl(event.target.value)}
                disabled={creating}
              />
              <div className="flex flex-wrap gap-2">
                <Badge>Best for livestream VODs</Badge>
                <Badge>Subtitles reused first</Badge>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="file" className="pt-5">
            <div className="grid gap-4 md:grid-cols-[1.15fr_0.85fr]">
              <div className="space-y-3">
                <Input
                  placeholder="/Users/you/video.mp4"
                  value={filePath}
                  onChange={(event) => setFilePath(event.target.value)}
                  disabled={creating}
                />
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    onClick={async () => {
                      const picked = await window.shipcut.invoke('dialog:pick-video', undefined);
                      if (picked) {
                        setFilePath(picked);
                      }
                    }}
                    disabled={creating}
                  >
                    <Upload size={14} />
                    Browse
                  </Button>
                </div>

                <div
                  className="rounded-xl border border-dashed border-line bg-secondary px-4 py-5 text-sm leading-6 text-secondary"
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={handleFileDrop}
                >
                  Drag and drop a local file here, or drop it anywhere in the app window.
                </div>
              </div>

              <Card className="border-dashed">
                <CardContent className="p-5">
                  <div className="flex items-center gap-2 text-primary">
                    <Video size={16} />
                    <span className="text-sm font-medium">Accepted media</span>
                  </div>
                  <div className="mt-3 text-sm leading-6 text-secondary">
                    `mp4`, `mov`, `mkv`, `webm`, `mp3`, and `wav` work. ShipCut keeps the source,
                    transcript, cuts, and publish metadata together in one workspace folder.
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>

      <ModalFooter>
        <Button variant="ghost" onClick={onClose} disabled={creating}>
          Cancel
        </Button>
        <Button
          onClick={() =>
            void onSubmit(
              mode === 'youtube'
                ? { type: 'youtube', url: youtubeUrl.trim() }
                : { type: 'file', filePath: filePath.trim() },
            )
          }
          disabled={creating || !canSubmit}
        >
          Run Pipeline
        </Button>
      </ModalFooter>
    </Modal>
  );
}
