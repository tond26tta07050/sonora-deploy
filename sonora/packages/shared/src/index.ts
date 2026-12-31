import { z } from 'zod';

/** Schema dùng chung web + worker (mục 6: packages/shared). */

export const TrackKind = z.enum(['song', 'beat', 'demo']);
export const Visibility = z.enum(['private', 'unlisted', 'public']);
export const TrackStatus = z.enum(['draft', 'uploaded', 'validating', 'processing', 'ready', 'failed']);
export const AudioKind = z.enum(['master', 'stream']);
export const Quality = z.enum(['standard', 'high', 'veryhigh', 'lossless']);

export const QUALITIES = [
  { id: 'standard', label: 'Standard', codec: 'AAC', bitrate: '128 kbps', ffmpegArgs: ['-c:a', 'aac', '-b:a', '128k'] },
  { id: 'high', label: 'High', codec: 'AAC', bitrate: '256 kbps', ffmpegArgs: ['-c:a', 'aac', '-b:a', '256k'] },
  { id: 'veryhigh', label: 'Very High', codec: 'AAC', bitrate: '320 kbps', ffmpegArgs: ['-c:a', 'aac', '-b:a', '320k'] },
  { id: 'lossless', label: 'Lossless', codec: 'FLAC', bitrate: '16-bit / 44,1 kHz', ffmpegArgs: ['-c:a', 'flac', '-sample_fmt', 's16', '-ar', '44100'] },
] as const;

export const CreateTrackSchema = z.object({
  artist_id: z.string().uuid(),
  title: z.string().min(1).max(200),
  kind: TrackKind.default('song'),
  genre: z.string().max(80).default(''),
  bpm: z.number().int().min(30).max(240).nullable().optional(),
  visibility: z.enum(['private', 'unlisted']).default('private'), // MVP: chưa public (mục 10)
  allow_download: z.boolean().default(false),
});

export const UpdateTrackSchema = CreateTrackSchema.partial().omit({ artist_id: true });

export const CreateUploadSchema = z.object({
  file_name: z.string().min(1).max(255),
  file_size: z.number().int().positive().max(200 * 1024 * 1024), // tối đa 200 MB (mục 7)
  content_type: z.string().max(120).default('application/octet-stream'),
});

export const CreateShareLinkSchema = z.object({
  track_id: z.string().uuid(),
  expires_in_hours: z.number().int().min(1).max(24 * 30).nullable().default(24),
});

export const CreatePlaylistSchema = z.object({
  title: z.string().min(1).max(120),
  visibility: z.enum(['private', 'unlisted']).default('private'),
});

export const AddTrackToPlaylistSchema = z.object({
  track_id: z.string().uuid(),
  position: z.number().int().min(0).optional(),
});

export const ReportSchema = z.object({
  track_id: z.string().uuid(),
  reason: z.string().min(3).max(1000),
});

export const StreamQuerySchema = z.object({
  quality: Quality.default('high'),
});

/** Lỗi thống nhất {error:{code,message,requestId}} (mục 11). */
export function apiError(code: string, message: string, status: number, requestId: string) {
  return { status, body: { error: { code, message, requestId } } };
}

export type TrackKindT = z.infer<typeof TrackKind>;
export type QualityT = z.infer<typeof Quality>;
