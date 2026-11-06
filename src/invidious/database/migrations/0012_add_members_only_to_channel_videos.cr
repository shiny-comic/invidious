module Invidious::Database::Migrations
  class AddThumbnailIdToPlaylists < Migration
    version 12

    def up(conn : DB::Connection)
      conn.exec <<-SQL
        ALTER TABLE public.channel_videos
          ADD COLUMN IF NOT EXISTS members_only boolean DEFAULT false;
      SQL
    end
  end
end
