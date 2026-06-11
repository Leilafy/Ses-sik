import React, { useEffect, useState, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';

interface Video {
  id: string;
  title: string;
  file_url: string;
  duration: number;
}

export const WatchPlayer: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [playlist, setPlaylist] = useState<Video[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!slug) return;

    const fetchScreenData = async () => {
      setLoading(true);
      const { data: screen, error } = await supabase
        .from('screens')
        .select(`
          *,
          playlists:active_playlist_id (
            id,
            playlist_items (
              video_id,
              order_index,
              videos (*)
            )
          )
        `)
        .eq('slug', slug)
        .single();

      if (error) {
        console.error('Error fetching screen:', error);
        setLoading(false);
        return;
      }

      if (screen && screen.playlists) {
        const videos = screen.playlists.playlist_items
          .sort((a: any, b: any) => a.order_index - b.order_index)
          .map((item: any) => item.videos)
          .filter(Boolean);
        
        setPlaylist(videos);
      }
      setLoading(false);
    };

    fetchScreenData();

    // Subscribe to screen changes (Realtime)
    const channel = supabase
      .channel(`screen-${slug}`)
      .on('postgres_changes', { 
        event: 'UPDATE', 
        schema: 'public', 
        table: 'screens', 
        filter: `slug=eq.${slug}` 
      }, () => {
        fetchScreenData(); // Refresh on update
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [slug]);

  const handleVideoEnd = () => {
    if (playlist.length > 0) {
      setCurrentIndex((prev) => (prev + 1) % playlist.length);
    }
  };

  useEffect(() => {
    if (videoRef.current && playlist[currentIndex]) {
      videoRef.current.src = playlist[currentIndex].file_url;
      videoRef.current.play().catch(e => console.warn('Autoplay prevented:', e));
    }
  }, [currentIndex, playlist]);

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black flex items-center justify-center text-white font-mono">
        LOADING SCREEN [{slug}]...
      </div>
    );
  }

  if (playlist.length === 0) {
    return (
      <div className="fixed inset-0 bg-black flex items-center justify-center text-white font-mono">
        NO PLAYLIST ASSIGNED TO [{slug}]
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black overflow-hidden">
      <video
        ref={videoRef}
        className="w-full h-full object-cover"
        onEnded={handleVideoEnd}
        autoPlay
        muted
        playsInline
      />
    </div>
  );
};
