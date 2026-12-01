-- Uploads up to 50 MB (lib/config.ts MAX_FILE_BYTES).
update storage.buckets set file_size_limit = 52428800 where id = 'documents';
