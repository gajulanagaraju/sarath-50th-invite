-- Sarath's 50th Birthday Evite — Supabase Database & Large Media Storage Setup
-- Run this once in your Supabase Dashboard -> SQL Editor.

-- 1. Create the RSVPs table
create table if not exists public.rsvps (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  attendance text not null,
  full_name text not null,
  email text not null,
  phone text default '',
  adults integer not null default 0,
  kids integer not null default 0,
  total_guests integer not null default 0,
  guest_names text default '',
  dietary text default '',
  allergies text default '',
  travel_flags text default '',
  travel_note text default '',
  birthday_toast text default '',
  video_link text default '',
  video_later boolean not null default false,
  uploaded_media jsonb not null default '[]'::jsonb,
  user_agent text default ''
);

-- Enable Row Level Security (only the server's SUPABASE_SERVICE_ROLE_KEY reads/writes)
alter table public.rsvps enable row level security;

-- 2. Create private Storage bucket for large birthday videos (up to 500 MB) and photos
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'tribute-media',
  'tribute-media',
  false,
  524288000,
  array[
    'video/mp4',
    'video/quicktime',
    'video/webm',
    'video/x-m4v',
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/heic',
    'image/heif'
  ]
)
on conflict (id) do update set
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
