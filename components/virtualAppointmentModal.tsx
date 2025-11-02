// components/VirtualAppointmentsModal.tsx - ADVANCED UI REDESIGN

import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Animated,
    Modal,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    useColorScheme,
    View,
} from 'react-native';
import { supabase } from '../lib/supabase';

type DoctorProfile = {
    first_name: string;
    last_name: string;
    specialty: string;
};

type VirtualAppointment = {
    id: string;
    scheduled_at: string;
    type: string;
    status: string;
    meeting_url: string | null;
    doctors: DoctorProfile;
};

interface VirtualAppointmentsModalProps {
    visible: boolean;
    onClose: () => void;
    onJoinCall: (appointmentId: string) => void;
}

const AppointmentCard = ({ appt, isDark, onJoin, isVerifying, delay }: any) => {
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideAnim = useRef(new Animated.Value(20)).current;

    useEffect(() => {
        Animated.parallel([
            Animated.timing(fadeAnim, {
                toValue: 1,
                duration: 500,
                delay,
                useNativeDriver: true,
            }),
            Animated.timing(slideAnim, {
                toValue: 0,
                duration: 500,
                delay,
                useNativeDriver: true,
            }),
        ]).start();
    }, []);

    const isAppointmentJoinable = (scheduledAt: string) => {
        const appointmentTime = new Date(scheduledAt);
        const now = new Date();
        const fifteenMinBefore = new Date(appointmentTime.getTime() - 15 * 60 * 1000);
        const oneHourAfter = new Date(appointmentTime.getTime() + 60 * 60 * 1000);
        return now >= fifteenMinBefore && now <= oneHourAfter;
    };

    const getTimeUntilAppointment = (scheduledAt: string) => {
        const appointmentTime = new Date(scheduledAt);
        const now = new Date();
        const diffMs = appointmentTime.getTime() - now.getTime();
        const diffMins = Math.floor(diffMs / 60000);
        const fifteenMinBefore = new Date(appointmentTime.getTime() - 15 * 60 * 1000);
        const oneHourAfter = new Date(appointmentTime.getTime() + 60 * 60 * 1000);

        if (now >= fifteenMinBefore && now <= oneHourAfter) {
            if (diffMins < 0) return 'In Progress';
            return 'Ready to Join';
        }

        if (diffMins < 0) {
            if (now > oneHourAfter) return 'Expired';
            return 'Started';
        }

        if (diffMins < 60) return `${diffMins}m`;
        const hours = Math.floor(diffMins / 60);
        const minutes = diffMins % 60;
        return `${hours}h ${minutes}m`;
    };

    const doctor = appt.doctors;
    if (!doctor) return null;

    const canJoin = isAppointmentJoinable(appt.scheduled_at);
    const timeInfo = getTimeUntilAppointment(appt.scheduled_at);
    const statusColor = canJoin ? '#10b981' : '#3b82f6';

    return (
        <Animated.View
            style={[
                styles.appointmentCard,
                isDark && styles.appointmentCardDark,
                canJoin && styles.appointmentCardJoinable,
                {
                    opacity: fadeAnim,
                    transform: [{ translateY: slideAnim }],
                },
            ]}
        >
            {/* Doctor Info Header */}
            <View style={styles.cardHeader}>
                <View style={[styles.doctorAvatar, { backgroundColor: statusColor + '20' }]}>
                    <Text style={[styles.doctorAvatarText, { color: statusColor }]}>
                        {doctor.last_name?.[0] || '?'}
                    </Text>
                </View>
                <View style={styles.doctorInfo}>
                    <Text style={[styles.doctorName, isDark && styles.textLight]}>
                        Dr. {doctor.first_name} {doctor.last_name}
                    </Text>
                    <Text style={[styles.doctorSpecialty, isDark && styles.textMuted]}>
                        {doctor.specialty}
                    </Text>
                </View>
                {canJoin && (
                    <View style={styles.liveIndicator}>
                        <View style={styles.liveDot} />
                        <Text style={styles.liveText}>Ready</Text>
                    </View>
                )}
            </View>

            {/* Appointment Details */}
            <View style={styles.cardBody}>
                <View style={styles.detailRow}>
                    <Ionicons name="calendar-outline" size={16} color={isDark ? '#9ca3af' : '#6b7280'} />
                    <Text style={[styles.detailText, isDark && styles.textMuted]}>
                        {new Date(appt.scheduled_at).toLocaleDateString('en-US', {
                            weekday: 'short',
                            month: 'short',
                            day: 'numeric',
                        })}
                    </Text>
                </View>
                <View style={styles.detailRow}>
                    <Ionicons name="time-outline" size={16} color={isDark ? '#9ca3af' : '#6b7280'} />
                    <Text style={[styles.detailText, isDark && styles.textMuted]}>
                        {new Date(appt.scheduled_at).toLocaleTimeString('en-US', {
                            hour: '2-digit',
                            minute: '2-digit',
                        })}
                    </Text>
                </View>
                <View style={styles.detailRow}>
                    <Ionicons name="videocam-outline" size={16} color={isDark ? '#9ca3af' : '#6b7280'} />
                    <Text style={[styles.detailText, isDark && styles.textMuted]}>
                        {appt.type}
                    </Text>
                </View>
            </View>

            {/* Action Footer */}
            <View style={styles.cardFooter}>
                <View style={[styles.timeBadge, { backgroundColor: statusColor + '15' }]}>
                    <Ionicons 
                        name={canJoin ? 'checkmark-circle' : 'time'} 
                        size={14} 
                        color={statusColor} 
                    />
                    <Text style={[styles.timeText, { color: statusColor }]}>
                        {canJoin ? timeInfo : `Starts in ${timeInfo}`}
                    </Text>
                </View>

                <TouchableOpacity
                    style={[
                        styles.joinButton,
                        canJoin ? styles.joinButtonActive : styles.joinButtonDisabled,
                    ]}
                    disabled={!canJoin || isVerifying}
                    onPress={onJoin}
                >
                    {isVerifying ? (
                        <ActivityIndicator size="small" color="#fff" />
                    ) : (
                        <>
                            <Ionicons name="videocam" size={18} color="#fff" />
                            <Text style={styles.joinButtonText}>
                                {canJoin ? 'Join Now' : 'Not Ready'}
                            </Text>
                        </>
                    )}
                </TouchableOpacity>
            </View>
        </Animated.View>
    );
};

export default function VirtualAppointmentsModal({
    visible,
    onClose,
    onJoinCall,
}: VirtualAppointmentsModalProps) {
    const scheme = useColorScheme();
    const isDark = scheme === 'dark';

    const [appointments, setAppointments] = useState<VirtualAppointment[]>([]);
    const [loading, setLoading] = useState(false);
    const [verifyingId, setVerifyingId] = useState<string | null>(null);

    useEffect(() => {
        if (!visible) return;

        const fetchVirtualAppointments = async () => {
            setLoading(true);
            try {
                const { data: { user } } = await supabase.auth.getUser();
                if (!user) {
                    Alert.alert('Session expired', 'Please log in again.');
                    return;
                }

                const { data: patient, error: patientError } = await supabase
                    .from('patients')
                    .select('id')
                    .eq('auth_id', user.id)
                    .single();

                if (patientError || !patient) {
                    Alert.alert('Error', 'Could not find your patient record.');
                    return;
                }

                const now = new Date().toISOString();

                const { data, error } = await supabase
                    .from('appointments')
                    .select(`
                        id,
                        scheduled_at,
                        type,
                        status,
                        meeting_url,
                        doctor_id,
                        doctors (first_name, last_name, specialty)
                    `)
                    .gte('scheduled_at', now)
                    .neq('status', 'cancelled')
                    .eq('patient_id', patient.id)
                    .order('scheduled_at', { ascending: true });

                if (error) {
                    console.error('Error fetching appointments:', error);
                    Alert.alert('Error', 'Could not load your virtual appointments.');
                    return;
                }

                const upcomingVirtuals = (data || []).filter((appt: any) => {
                    const type = appt.type?.toLowerCase().trim() || '';
                    return (
                        type.includes('virtual') ||
                        type.includes('tele') ||
                        type.includes('online') ||
                        type.includes('video')
                    );
                });

                setAppointments(upcomingVirtuals);
            } catch (err) {
                console.error('Fetch error:', err);
                Alert.alert('Error', 'An unexpected error occurred.');
            } finally {
                setLoading(false);
            }
        };

        fetchVirtualAppointments();
    }, [visible]);

    const handleJoinAppointment = async (appointment: VirtualAppointment) => {
        const appointmentTime = new Date(appointment.scheduled_at);
        const now = new Date();
        const fifteenMinBefore = new Date(appointmentTime.getTime() - 15 * 60 * 1000);
        const oneHourAfter = new Date(appointmentTime.getTime() + 60 * 60 * 1000);
        const canJoin = now >= fifteenMinBefore && now <= oneHourAfter;

        if (!canJoin) {
            Alert.alert('Cannot Join Yet', 'You can join 15 minutes before the scheduled time.');
            return;
        }

        setVerifyingId(appointment.id);
        try {
            const { data, error } = await supabase
                .from('appointments')
                .select('id, status')
                .eq('id', appointment.id)
                .single();

            if (error || !data) {
                Alert.alert('Error', 'Could not verify appointment.');
                setVerifyingId(null);
                return;
            }

            if (data.status === 'cancelled') {
                Alert.alert('Cancelled', 'This appointment has been cancelled.');
                setVerifyingId(null);
                return;
            }

            setVerifyingId(null);
            onJoinCall(appointment.id);
            onClose();
        } catch (err) {
            console.error('Join error:', err);
            Alert.alert('Error', 'Something went wrong. Please try again.');
            setVerifyingId(null);
        }
    };

    return (
        <Modal animationType="slide" transparent={false} visible={visible} onRequestClose={onClose}>
            <SafeAreaView style={[styles.container, isDark && styles.containerDark]}>
                {/* Header */}
                <View style={[styles.header, isDark && styles.headerDark]}>
                    <View style={styles.headerLeft}>
                        <TouchableOpacity onPress={onClose} style={styles.backButton}>
                            <Ionicons name="chevron-back" size={28} color={isDark ? '#fff' : '#1f2937'} />
                        </TouchableOpacity>
                        <View>
                            <Text style={[styles.headerTitle, isDark && styles.textLight]}>
                                Virtual Consultations
                            </Text>
                            <Text style={[styles.headerSubtitle, isDark && styles.textMuted]}>
                                Select appointment to join
                            </Text>
                        </View>
                    </View>
                </View>

                <ScrollView
                    style={styles.content}
                    contentContainerStyle={styles.contentContainer}
                    showsVerticalScrollIndicator={false}
                >
                    {loading ? (
                        <View style={styles.loadingContainer}>
                            <ActivityIndicator size="large" color="#10b981" />
                            <Text style={[styles.loadingText, isDark && styles.textMuted]}>
                                Loading appointments...
                            </Text>
                        </View>
                    ) : appointments.length === 0 ? (
                        <View style={styles.emptyState}>
                            <View style={styles.emptyIconContainer}>
                                <Ionicons
                                    name="videocam-off-outline"
                                    size={64}
                                    color={isDark ? '#4b5563' : '#d1d5db'}
                                />
                            </View>
                            <Text style={[styles.emptyTitle, isDark && styles.textLight]}>
                                No Virtual Appointments
                            </Text>
                            <Text style={[styles.emptyText, isDark && styles.textMuted]}>
                                You don't have any upcoming virtual consultations scheduled at this time.
                            </Text>
                        </View>
                    ) : (
                        <>
                            <View style={[styles.infoCard, isDark && styles.infoCardDark]}>
                                <Ionicons name="information-circle" size={20} color="#3b82f6" />
                                <Text style={[styles.infoText, isDark && styles.textMuted]}>
                                    You can join appointments 15 minutes before the scheduled time
                                </Text>
                            </View>

                            {appointments.map((appt, index) => (
                                <AppointmentCard
                                    key={appt.id}
                                    appt={appt}
                                    isDark={isDark}
                                    onJoin={() => handleJoinAppointment(appt)}
                                    isVerifying={verifyingId === appt.id}
                                    delay={index * 100}
                                />
                            ))}
                        </>
                    )}
                </ScrollView>
            </SafeAreaView>
        </Modal>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#f9fafb',
    },
    containerDark: {
        backgroundColor: '#0f172a',
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 12,
        backgroundColor: '#fff',
        borderBottomWidth: 1,
        borderBottomColor: '#e5e7eb',
    },
    headerDark: {
        backgroundColor: '#1e293b',
        borderBottomColor: '#334155',
    },
    headerLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    backButton: {
        padding: 4,
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: '#1f2937',
    },
    headerSubtitle: {
        fontSize: 13,
        color: '#6b7280',
        marginTop: 2,
    },
    content: {
        flex: 1,
    },
    contentContainer: {
        padding: 16,
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingVertical: 80,
    },
    loadingText: {
        marginTop: 16,
        fontSize: 15,
        color: '#6b7280',
    },
    emptyState: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingVertical: 80,
    },
    emptyIconContainer: {
        width: 120,
        height: 120,
        borderRadius: 60,
        backgroundColor: '#f3f4f6',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 24,
    },
    emptyTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: '#1f2937',
        marginBottom: 8,
    },
    emptyText: {
        fontSize: 15,
        color: '#6b7280',
        textAlign: 'center',
        lineHeight: 22,
        maxWidth: 280,
    },
    infoCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: '#eff6ff',
        padding: 16,
        borderRadius: 12,
        marginBottom: 16,
    },
    infoCardDark: {
        backgroundColor: '#1e3a8a20',
    },
    infoText: {
        flex: 1,
        fontSize: 14,
        color: '#3b82f6',
        lineHeight: 20,
    },
    appointmentCard: {
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: 20,
        marginBottom: 16,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
        elevation: 2,
        borderWidth: 2,
        borderColor: 'transparent',
    },
    appointmentCardDark: {
        backgroundColor: '#1e293b',
    },
    appointmentCardJoinable: {
        borderColor: '#10b981',
        shadowColor: '#10b981',
        shadowOpacity: 0.15,
    },
    cardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 16,
        paddingBottom: 16,
        borderBottomWidth: 1,
        borderBottomColor: '#f3f4f6',
    },
    doctorAvatar: {
        width: 56,
        height: 56,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    doctorAvatarText: {
        fontSize: 22,
        fontWeight: '700',
    },
    doctorInfo: {
        flex: 1,
    },
    doctorName: {
        fontSize: 17,
        fontWeight: '700',
        color: '#1f2937',
        marginBottom: 4,
    },
    doctorSpecialty: {
        fontSize: 14,
        color: '#6b7280',
    },
    liveIndicator: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: '#10b98115',
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 8,
    },
    liveDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: '#10b981',
    },
    liveText: {
        fontSize: 12,
        fontWeight: '700',
        color: '#10b981',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    cardBody: {
        gap: 10,
        marginBottom: 16,
    },
    detailRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    detailText: {
        fontSize: 14,
        color: '#6b7280',
    },
    cardFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingTop: 16,
        borderTopWidth: 1,
        borderTopColor: '#f3f4f6',
    },
    timeBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 10,
    },
    timeText: {
        fontSize: 13,
        fontWeight: '700',
    },
    joinButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 20,
        paddingVertical: 10,
        borderRadius: 10,
    },
    joinButtonActive: {
        backgroundColor: '#10b981',
    },
    joinButtonDisabled: {
        backgroundColor: '#9ca3af',
        opacity: 0.5,
    },
    joinButtonText: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '700',
    },
    textLight: {
        color: '#fff',
    },
    textMuted: {
        color: '#9ca3af',
    },
});