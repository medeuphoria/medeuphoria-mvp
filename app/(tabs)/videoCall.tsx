// app/videoCall.tsx - Complete Twilio Video Implementation
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  PermissionsAndroid,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  useColorScheme,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  TwilioVideo,
  TwilioVideoLocalView,
  TwilioVideoParticipantView,
} from 'react-native-twilio-video-webrtc';
import { supabase } from '../../lib/supabase';

type RemoteParticipant = {
  sid: string;
  identity: string;
};

export default function VideoCall() {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const router = useRouter();
  const params = useLocalSearchParams();

  const appointmentId = Array.isArray(params.appointmentId)
    ? params.appointmentId[0]
    : params.appointmentId || '';
  const isDoctor = params.isDoctor === 'true';

  const twilioRef = useRef<any>(null);
  const [isJoined, setIsJoined] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [remoteParticipants, setRemoteParticipants] = useState<RemoteParticipant[]>([]);
  const [callStartTime, setCallStartTime] = useState<Date | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [hasPermissions, setHasPermissions] = useState(false);

  // Request permissions
  const requestPermissions = useCallback(async () => {
    try {
      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.CAMERA,
          PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        ]);

        const hasCamera =
          granted['android.permission.CAMERA'] === PermissionsAndroid.RESULTS.GRANTED;
        const hasAudio =
          granted['android.permission.RECORD_AUDIO'] === PermissionsAndroid.RESULTS.GRANTED;

        if (hasCamera && hasAudio) {
          console.log('✅ Permissions granted');
          setHasPermissions(true);
          return true;
        } else {
          Alert.alert('Permissions Required', 'Camera and microphone access needed', [
            { text: 'OK', onPress: () => router.back() },
          ]);
          return false;
        }
      } else {
        setHasPermissions(true);
        return true;
      }
    } catch (err) {
      console.error('Permission error:', err);
      return false;
    }
  }, [router]);

  // Initialize
  useEffect(() => {
    console.log('📱 VideoCall mounted:', { appointmentId, isDoctor });

    if (!appointmentId) {
      Alert.alert('Error', 'Missing appointment details', [
        { text: 'OK', onPress: () => router.back() },
      ]);
      return;
    }

    requestPermissions();

    return () => {
      console.log('🧹 Cleaning up...');
      if (twilioRef.current && isJoined) {
        try {
          twilioRef.current.disconnect();
        } catch (e) {
          console.error('Cleanup error:', e);
        }
      }
    };
  }, [appointmentId, isDoctor, requestPermissions]);

  // Join call
  const joinCall = useCallback(async () => {
    if (isJoined || isConnecting || !twilioRef.current) return;

    try {
      setIsConnecting(true);
      console.log('🔐 Getting user...');

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError || !user) {
        throw new Error('Not authenticated');
      }

      console.log('📞 Requesting Twilio token...');
      const { data, error } = await supabase.functions.invoke('smooth-api', {
        body: { appointmentId, userId: user.id },
      });

      if (error || !data?.token) {
        throw new Error(error?.message || 'No token received');
      }

      console.log('✅ Token received');
      console.log('📍 Room:', data.roomName);

      // Connect using token only (no second parameter)
      await twilioRef.current.connect({
        accessToken: data.token,
        roomName: data.roomName
      });

      console.log('🎉 Connect called successfully');
    } catch (e: any) {
      console.error('❌ Join error:', e);
      setIsConnecting(false);
      Alert.alert('Connection Error', e.message, [
        { text: 'Retry', onPress: joinCall },
        { text: 'Cancel', onPress: () => router.back(), style: 'cancel' },
      ]);
    }
  }, [isJoined, isConnecting, appointmentId]);

  // Leave call
  const leaveCall = useCallback(async () => {
    try {
      console.log('🚪 Leaving call...');

      if (twilioRef.current) {
        await twilioRef.current.disconnect();
      }

      if (callStartTime && appointmentId) {
        const duration = Math.floor((Date.now() - callStartTime.getTime()) / 60000);
        await supabase
          .from('appointments')
          .update({
            status: 'completed',
            call_ended_at: new Date().toISOString(),
            call_duration_minutes: duration,
          })
          .eq('id', appointmentId);
      }

      setIsJoined(false);
      setRemoteParticipants([]);
      router.back();
    } catch (e) {
      console.error('❌ Leave error:', e);
      router.back();
    }
  }, [callStartTime, appointmentId, router]);

  // Twilio Event Handlers
  const handleRoomDidConnect = useCallback(
    async ({ roomName, participants }: any) => {
      console.log('✅ CONNECTED to room:', roomName);
      console.log('👥 Participants:', participants?.length || 0);
      setIsJoined(true);
      setIsConnecting(false);
      setCallStartTime(new Date());
      setRemoteParticipants(participants || []);

      try {
        await supabase
          .from('appointments')
          .update({
            status: 'in_progress',
            call_started_at: new Date().toISOString(),
          })
          .eq('id', appointmentId);
        console.log('✅ Appointment updated');
      } catch (err) {
        console.error('⚠️ Failed to update appointment:', err);
      }
    },
    [appointmentId]
  );

  const handleRoomDidDisconnect = useCallback(({ roomName, error }: any) => {
    console.log('👋 Disconnected from room:', roomName);
    if (error) {
      console.error('Disconnect error:', error);
      Alert.alert('Disconnected', error?.message || 'Call ended');
    }
    setIsJoined(false);
    setIsConnecting(false);
    setRemoteParticipants([]);
  }, []);

  const handleRoomDidFailToConnect = useCallback(
    ({ roomName, error }: any) => {
      console.error('❌ FAILED to connect:', roomName, error);
      setIsConnecting(false);
      Alert.alert('Connection Failed', error?.message || 'Could not connect', [
        { text: 'Retry', onPress: joinCall },
        { text: 'Cancel', onPress: () => router.back(), style: 'cancel' },
      ]);
    },
    [joinCall, router]
  );

  const handleParticipantAddedVideoTrack = useCallback(({ participant }: any) => {
    console.log('📹 Participant video added:', participant.identity);
    setRemoteParticipants((prev) => {
      if (prev.some((p) => p.sid === participant.sid)) return prev;
      return [...prev, participant];
    });
  }, []);

  const handleParticipantRemovedVideoTrack = useCallback(({ participant }: any) => {
    console.log('❌ Participant video removed:', participant.identity);
    setRemoteParticipants((prev) => prev.filter((p) => p.sid !== participant.sid));
  }, []);

  // Controls
  const toggleMute = useCallback(() => {
    if (!twilioRef.current || !isJoined) return;
    const newMute = !isMuted;
    twilioRef.current.setLocalAudioEnabled(!newMute);
    setIsMuted(newMute);
    console.log('🔇 Muted:', newMute);
  }, [isMuted, isJoined]);

  const toggleVideo = useCallback(() => {
    if (!twilioRef.current || !isJoined) return;
    const newVideoOff = !isVideoOff;
    twilioRef.current.setLocalVideoEnabled(!newVideoOff);
    setIsVideoOff(newVideoOff);
    console.log('📹 Video off:', newVideoOff);
  }, [isVideoOff, isJoined]);

  const switchCamera = useCallback(() => {
    if (!twilioRef.current) return;
    twilioRef.current.flipCamera();
    console.log('🔄 Camera flipped');
  }, []);

  // Render
  const mainParticipant = remoteParticipants[0];

  return (
    <SafeAreaView style={[styles.container, isDark && styles.containerDark]} edges={['top']}>
      <TwilioVideo
        ref={twilioRef}
        onRoomDidConnect={handleRoomDidConnect}
        onRoomDidDisconnect={handleRoomDidDisconnect}
        onRoomDidFailToConnect={handleRoomDidFailToConnect}
        onParticipantAddedVideoTrack={handleParticipantAddedVideoTrack}
        onParticipantRemovedVideoTrack={handleParticipantRemovedVideoTrack}
      />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => {
            if (isJoined) {
              Alert.alert('Leave Call?', 'End this consultation?', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Leave', style: 'destructive', onPress: leaveCall },
              ]);
            } else {
              router.back();
            }
          }}
          style={styles.backButton}
        >
          <Ionicons name="close" size={24} color="#fff" />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Virtual Consultation</Text>

        {isJoined && (
          <View style={styles.statusBadge}>
            <View style={styles.liveDot} />
            <Text style={styles.statusText}>LIVE</Text>
          </View>
        )}
        {!isJoined && <View style={{ width: 80 }} />}
      </View>

      {/* Video Container */}
      <View style={styles.videoContainer}>
        {isConnecting ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color="#10b981" />
            <Text style={styles.loadingText}>Connecting...</Text>
            <Text style={styles.loadingSubtext}>Please wait</Text>
          </View>
        ) : !isJoined ? (
          <View style={styles.previewContainer}>
            <TwilioVideoLocalView enabled style={styles.fullscreenVideo} />
            <View style={styles.previewOverlay}>
              <Ionicons name="videocam" size={48} color="#10b981" />
              <Text style={styles.previewTitle}>Ready to join?</Text>
              <Text style={styles.previewSubtext}>
                Your {isDoctor ? 'patient' : 'doctor'} will see you
              </Text>
            </View>
            <TouchableOpacity style={styles.switchCameraBtn} onPress={switchCamera}>
              <Ionicons name="camera-reverse" size={24} color="#fff" />
            </TouchableOpacity>
          </View>
        ) : mainParticipant ? (
          <View style={styles.callContainer}>
            <TwilioVideoParticipantView
              style={styles.fullscreenVideo}
              participantSid={mainParticipant.sid}
            />
            {!isVideoOff && (
              <View style={styles.localPreview}>
                <TwilioVideoLocalView enabled style={styles.localVideo} />
                <TouchableOpacity style={styles.switchCameraBtnSmall} onPress={switchCamera}>
                  <Ionicons name="camera-reverse" size={18} color="#fff" />
                </TouchableOpacity>
              </View>
            )}
          </View>
        ) : (
          <View style={styles.callContainer}>
            <TwilioVideoLocalView enabled style={styles.fullscreenVideo} />
            <View style={styles.waitingOverlay}>
              <Ionicons name="person-outline" size={64} color="#fff" />
              <Text style={styles.waitingText}>
                Waiting for {isDoctor ? 'patient' : 'doctor'}...
              </Text>
            </View>
            <TouchableOpacity style={styles.switchCameraBtn} onPress={switchCamera}>
              <Ionicons name="camera-reverse" size={24} color="#fff" />
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Controls */}
      <View style={styles.controls}>
        <TouchableOpacity
          style={[styles.controlButton, isMuted && styles.controlButtonActive]}
          onPress={toggleMute}
          disabled={!isJoined}
        >
          <Ionicons
            name={isMuted ? 'mic-off' : 'mic'}
            size={26}
            color={isMuted ? '#ef4444' : '#fff'}
          />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.controlButton, isVideoOff && styles.controlButtonActive]}
          onPress={toggleVideo}
          disabled={!isJoined}
        >
          <Ionicons
            name={isVideoOff ? 'videocam-off' : 'videocam'}
            size={26}
            color={isVideoOff ? '#ef4444' : '#fff'}
          />
        </TouchableOpacity>

        {isJoined ? (
          <TouchableOpacity style={styles.endCallButton} onPress={leaveCall}>
            <Ionicons name="call" size={30} color="#fff" />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.joinCallButton, (isConnecting || !hasPermissions) && styles.buttonDisabled]}
            onPress={joinCall}
            disabled={isConnecting || !hasPermissions}
          >
            <Ionicons name="videocam" size={28} color="#fff" />
            <Text style={styles.joinText}>Join</Text>
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  containerDark: { backgroundColor: '#000' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: 'rgba(15, 23, 42, 0.8)',
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 100,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: { fontSize: 17, fontWeight: '700', color: '#fff', flex: 1, textAlign: 'center' },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    gap: 6,
  },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#ef4444' },
  statusText: { color: '#ef4444', fontSize: 12, fontWeight: '700' },
  videoContainer: { flex: 1 },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    gap: 16,
  },
  loadingText: { fontSize: 18, color: '#fff', fontWeight: '600' },
  loadingSubtext: { fontSize: 14, color: '#9ca3af' },
  previewContainer: { flex: 1, position: 'relative' },
  fullscreenVideo: { flex: 1, width: '100%', height: '100%' },
  previewOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  previewTitle: { fontSize: 24, fontWeight: '700', color: '#fff' },
  previewSubtext: { fontSize: 16, color: '#e5e7eb', textAlign: 'center' },
  callContainer: { flex: 1, position: 'relative' },
  localPreview: {
    position: 'absolute',
    width: 120,
    height: 160,
    bottom: 120,
    right: 16,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: '#10b981',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },
  localVideo: { flex: 1 },
  switchCameraBtn: {
    position: 'absolute',
    top: 80,
    right: 16,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  switchCameraBtnSmall: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  waitingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  waitingText: { fontSize: 20, fontWeight: '600', color: '#fff', textAlign: 'center' },
  controls: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 24,
    paddingBottom: 32,
    gap: 20,
    backgroundColor: 'rgba(15, 23, 42, 0.95)',
  },
  controlButton: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#334155',
    justifyContent: 'center',
    alignItems: 'center',
  },
  controlButtonActive: { backgroundColor: '#ef4444' },
  endCallButton: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#ef4444',
    justifyContent: 'center',
    alignItems: 'center',
  },
  joinCallButton: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#10b981',
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonDisabled: { opacity: 0.5 },
  joinText: { color: '#fff', fontSize: 11, fontWeight: '700', marginTop: 2 },
});