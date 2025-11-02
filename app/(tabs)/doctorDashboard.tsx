// DoctorDashboard.tsx - Complete Doctor-Side Video Call Setup with Enhanced UI

import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Animated,
    Dimensions,
    FlatList,
    Modal,
    RefreshControl,
    SafeAreaView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
    useColorScheme
} from "react-native";
import DoctorAppointmentDetailsModal from "../../components/docAppointmentsModal";
import { supabase } from "../../lib/supabase";

const { width } = Dimensions.get('window');

type DoctorProfile = {
    id: string;
    first_name: string;
    last_name: string;
    specialty: string;
};

type Appointment = {
    id: string;
    scheduled_at: string;
    type: string;
    status: "scheduled" | "completed" | "cancelled" | "in_progress";
    patients: {
        first_name: string;
        last_name: string;
    };
    meeting_url: string | null;
};

type QuickStat = {
    icon: string;
    label: string;
    value: string | number;
    color: string;
    badge?: number;
    onPress?: () => void;
};

// Utility functions
const isToday = (dateString: string) => {
    const today = new Date();
    const date = new Date(dateString);
    return (
        date.getDate() === today.getDate() &&
        date.getMonth() === today.getMonth() &&
        date.getFullYear() === today.getFullYear()
    );
};

// Constants
const CONSULTATION_DURATION_MS = 30 * 60 * 1000; // 30 min
const JOIN_WINDOW_BEFORE_MS = 10 * 60 * 1000; // 10 min early

// Helper: determine appointment time window
const getTimeStatus = (scheduledAt: string) => {
    const now = new Date().getTime();
    const start = new Date(scheduledAt).getTime();
    const joinWindowStart = start - JOIN_WINDOW_BEFORE_MS;
    const end = start + CONSULTATION_DURATION_MS;

    const minsUntilStart = Math.ceil((start - now) / 60000);
    const minsUntilJoinWindow = Math.ceil((joinWindowStart - now) / 60000);
    const minsLeft = Math.ceil((end - now) / 60000);

    if (now < joinWindowStart) {
        return { 
            status: "upcoming", 
            text: `Starts in ${minsUntilStart}m`, 
            canJoin: false,
            isUrgent: minsUntilJoinWindow <= 10 && minsUntilJoinWindow > 0
        };
    } else if (now >= joinWindowStart && now < start) {
        return { 
            status: "ready", 
            text: `Ready (${Math.ceil((start - now) / 60000)}m early)`, 
            canJoin: true,
            isUrgent: false
        };
    } else if (now >= start && now < end) {
        return { 
            status: "in_progress", 
            text: `Live (${minsLeft}m left)`, 
            canJoin: true,
            isUrgent: false
        };
    } else {
        return { 
            status: "ended", 
            text: "Ended", 
            canJoin: false,
            isUrgent: false
        };
    }
};

// ====================================================================
// Virtual Appointments List Modal Component
// ====================================================================
type VirtualListModalProps = {
    visible: boolean;
    onClose: () => void;
    appointments: Appointment[];
    onJoinCall: (appointmentId: string) => void;
    isDark: boolean;
};

const VirtualAppointmentsListModal = ({
    visible,
    onClose,
    appointments,
    onJoinCall,
    isDark,
}: VirtualListModalProps) => {
    const [refreshing, setRefreshing] = useState(false);
    
    // Sort by scheduled time
    const sortedAppointments = [...appointments].sort((a, b) => 
        new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime()
    );

    const AppointmentItem = ({ item }: { item: Appointment }) => {
        const time = new Date(item.scheduled_at).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
        });

        const timeStatus = getTimeStatus(item.scheduled_at);
        const pulseAnim = useRef(new Animated.Value(1)).current;
        const glowAnim = useRef(new Animated.Value(0)).current;

        useEffect(() => {
            let pulseLoop: Animated.CompositeAnimation | null = null;
            let glowLoop: Animated.CompositeAnimation | null = null;
            
            if (timeStatus.canJoin) {
                // Pulse animation for joinable calls
                pulseLoop = Animated.loop(
                    Animated.sequence([
                        Animated.timing(pulseAnim, {
                            toValue: 1.03,
                            duration: 1000,
                            useNativeDriver: true,
                        }),
                        Animated.timing(pulseAnim, {
                            toValue: 1,
                            duration: 1000,
                            useNativeDriver: true,
                        }),
                    ])
                );
                pulseLoop.start();

                // Glow effect for live calls
                if (timeStatus.status === 'in_progress') {
                    glowLoop = Animated.loop(
                        Animated.sequence([
                            Animated.timing(glowAnim, {
                                toValue: 1,
                                duration: 1200,
                                useNativeDriver: true,
                            }),
                            Animated.timing(glowAnim, {
                                toValue: 0,
                                duration: 1200,
                                useNativeDriver: true,
                            }),
                        ])
                    );
                    glowLoop.start();
                }
            } else {
                pulseAnim.stopAnimation(() => pulseAnim.setValue(1));
                glowAnim.stopAnimation(() => glowAnim.setValue(0));
            }

            return () => {
                if (pulseLoop) pulseLoop.stop();
                if (glowLoop) glowLoop.stop();
            };
        }, [timeStatus.canJoin, timeStatus.status]);

        const getStatusColor = () => {
            switch (timeStatus.status) {
                case 'ready': return '#10b981';
                case 'in_progress': return '#3b82f6';
                case 'upcoming': return timeStatus.isUrgent ? '#ff9800' : '#6b7280';
                default: return '#6b7280';
            }
        };

        const glowOpacity = glowAnim.interpolate({
            inputRange: [0, 1],
            outputRange: [0, 0.3],
        });

        return (
            <Animated.View 
                style={[
                    modalStyles.appointmentItem, 
                    isDark && modalStyles.appointmentItemDark,
                    { 
                        borderLeftColor: getStatusColor(),
                        transform: timeStatus.canJoin ? [{ scale: pulseAnim }] : []
                    }
                ]}
            >
                {/* Glow effect for live calls */}
                {timeStatus.status === 'in_progress' && (
                    <Animated.View 
                        style={[
                            modalStyles.glowEffect,
                            { 
                                opacity: glowOpacity,
                                backgroundColor: getStatusColor(),
                            }
                        ]} 
                    />
                )}
                
                <View style={modalStyles.itemLeft}>
                    <View style={modalStyles.timeContainer}>
                        <View style={modalStyles.timeWithIcon}>
                            <Ionicons 
                                name={timeStatus.status === 'in_progress' ? "radio-button-on" : 
                                      timeStatus.canJoin ? "play-circle" : "time-outline"} 
                                size={16} 
                                color={getStatusColor()} 
                            />
                            <Text style={[modalStyles.itemTime, { color: getStatusColor() }]}>
                                {time}
                            </Text>
                        </View>
                        <View style={[
                            modalStyles.statusBadge, 
                            { backgroundColor: getStatusColor() + '20' }
                        ]}>
                            <Text style={[modalStyles.statusText, { color: getStatusColor() }]}>
                                {timeStatus.text}
                            </Text>
                        </View>
                    </View>
                    
                    <Text style={[modalStyles.itemPatient, isDark && modalStyles.textLight]}>
                        {item.patients.first_name} {item.patients.last_name}
                    </Text>
                    
                    <View style={modalStyles.metaRow}>
                        <View style={modalStyles.meetingInfo}>
                            <Ionicons name="videocam" size={12} color="#10b981" />
                            <Text style={[modalStyles.meetingUrl, { color: '#10b981' }]}>
                                Video room ready
                            </Text>
                        </View>
                        
                        {timeStatus.status === 'in_progress' && (
                            <View style={modalStyles.liveIndicator}>
                                <View style={modalStyles.liveDot} />
                                <Text style={modalStyles.liveText}>LIVE</Text>
                            </View>
                        )}
                    </View>
                </View>
                
                <TouchableOpacity
                    style={[
                        modalStyles.joinButton,
                        !timeStatus.canJoin && modalStyles.joinButtonDisabled,
                        timeStatus.status === 'ready' && modalStyles.joinButtonReady,
                        timeStatus.status === 'in_progress' && modalStyles.joinButtonInProgress,
                    ]}
                    onPress={() => onJoinCall(item.id)}
                    disabled={!timeStatus.canJoin}
                >
                    <Ionicons 
                        name={timeStatus.canJoin ? "videocam" : "time-outline"} 
                        size={20} 
                        color="#fff" 
                    />
                    <Text style={modalStyles.joinButtonText}>
                        {timeStatus.status === 'in_progress' ? 'Join Live' : 
                         timeStatus.status === 'ready' ? 'Join Now' : 'Not Ready'}
                    </Text>
                </TouchableOpacity>
            </Animated.View>
        );
    };

    return (
        <Modal
            animationType="slide"
            transparent={true}
            visible={visible}
            onRequestClose={onClose}
        >
            <View style={modalStyles.modalOverlay}>
                <View style={[modalStyles.modalContent, isDark && modalStyles.modalContentDark]}>
                    <View style={modalStyles.modalHeader}>
                        <View>
                            <Text style={[modalStyles.modalTitle, isDark && modalStyles.textLight]}>
                                🎥 Virtual Consultations
                            </Text>
                            <Text style={[modalStyles.modalSubtitle, isDark && modalStyles.textMuted]}>
                                {sortedAppointments.filter(a => getTimeStatus(a.scheduled_at).canJoin).length} ready to join · {sortedAppointments.length} total today
                            </Text>
                        </View>
                        <TouchableOpacity onPress={onClose} style={modalStyles.closeBtn}>
                            <Ionicons name="close-circle" size={28} color={isDark ? "#fff" : "#333"} />
                        </TouchableOpacity>
                    </View>
                    
                    <FlatList
                        data={sortedAppointments}
                        keyExtractor={(item) => item.id}
                        renderItem={({ item }) => <AppointmentItem item={item} />}
                        contentContainerStyle={modalStyles.listContainer}
                        ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
                        refreshControl={
                            <RefreshControl
                                refreshing={refreshing}
                                onRefresh={() => {
                                    setRefreshing(true);
                                    setTimeout(() => setRefreshing(false), 500);
                                }}
                                tintColor={isDark ? "#fff" : "#4f1fc0"}
                            />
                        }
                        ListEmptyComponent={() => (
                            <View style={modalStyles.emptyState}>
                                <Ionicons name="videocam-off" size={48} color="#ccc" />
                                <Text style={[modalStyles.emptyTitle, isDark && modalStyles.textLight]}>
                                    No Virtual Appointments
                                </Text>
                                <Text style={[modalStyles.emptyText, isDark && modalStyles.textMuted]}>
                                    You don't have any virtual consultations scheduled for today.
                                </Text>
                            </View>
                        )}
                    />
                </View>
            </View>
        </Modal>
    );
};

// ====================================================================
// Main Dashboard Component
// ====================================================================
export default function DoctorDashboard() {
    const router = useRouter();
    const scheme = useColorScheme();
    const isDark = scheme === "dark";

    // Animation refs
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideAnim = useRef(new Animated.Value(30)).current;

    // State
    const [doctorProfile, setDoctorProfile] = useState<DoctorProfile | null>(null);
    const [todaysAppointments, setTodaysAppointments] = useState<Appointment[]>([]);
    const [upcomingAppointments, setUpcomingAppointments] = useState<Appointment[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
    const [modalVisible, setModalVisible] = useState(false);
    const [virtualAppointmentsModalVisible, setVirtualAppointmentsModalVisible] = useState(false);
    const [todaysVirtualAppointments, setTodaysVirtualAppointments] = useState<Appointment[]>([]);

    // Quick stats
    const [totalPatientsToday, setTotalPatientsToday] = useState(0);
    const [virtualCallsToday, setVirtualCallsToday] = useState(0);
    const [pendingResults] = useState(0);
    const [unreadMessages] = useState(0);

    useEffect(() => {
        // Entrance animations
        Animated.parallel([
            Animated.timing(fadeAnim, {
                toValue: 1,
                duration: 600,
                useNativeDriver: true,
            }),
            Animated.timing(slideAnim, {
                toValue: 0,
                duration: 400,
                useNativeDriver: true,
            }),
        ]).start();
    }, []);

    const handleJoinCall = (appointmentId: string) => {
        console.log('🎥 Doctor joining call for appointment:', appointmentId);
        
        // Navigate to video call screen - CORRECTED PATH
        router.push({
            pathname: '/videoCall', // Use absolute path from app directory
            params: { 
                appointmentId,
                isDoctor: 'true' // Critical: identifies as doctor
            }
        });
        
        // Close modals
        setVirtualAppointmentsModalVisible(false);
        setModalVisible(false);
        setSelectedAppointment(null);
    };

    const fetchAppointments = useCallback(async (doctorId: string) => {
        try {
            const { data, error } = await supabase
                .from("appointments")
                .select(`
                    id,
                    scheduled_at,
                    type,
                    status,
                    meeting_url,
                    patients (first_name, last_name)
                `)
                .eq("doctor_id", doctorId)
                .neq("status", "cancelled")
                .order("scheduled_at", { ascending: true });

            if (error) throw error;

            const now = Date.now();
            const filtered = (data as Appointment[]).filter((appt) => {
                const start = new Date(appt.scheduled_at).getTime();
                const end = start + CONSULTATION_DURATION_MS;
                return end > now;
            });

            const today = filtered.filter((appt) => isToday(appt.scheduled_at));
            const upcoming = filtered.filter((appt) => !isToday(appt.scheduled_at));

            // Filter virtual appointments for today
            const virtualToday = today.filter(appt => {
                const timeStatus = getTimeStatus(appt.scheduled_at);
                return appt.type.toLowerCase() === "virtual" && 
                       timeStatus.status !== "ended";
            });

            setTodaysAppointments(today);
            setUpcomingAppointments(upcoming);
            setTodaysVirtualAppointments(virtualToday);
            setTotalPatientsToday(today.length);
            setVirtualCallsToday(virtualToday.length);
        } catch (err) {
            console.error("fetchAppointments error:", err);
        }
    }, []);

    const fetchDoctorData = useCallback(async () => {
        setLoading(true);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) {
                router.replace("/doctorLogin");
                return;
            }

            const { data: profileData, error: profileError } = await supabase
                .from("doctors")
                .select("id, first_name, last_name, specialty")
                .eq("auth_id", user.id)
                .single();

            if (profileError || !profileData) {
                Alert.alert("Error", "Doctor profile not found.");
                await supabase.auth.signOut();
                router.replace("/doctorLogin");
                return;
            }

            setDoctorProfile(profileData as DoctorProfile);
            await fetchAppointments(profileData.id);
        } catch (error: any) {
            Alert.alert("Error", "Could not fetch data.");
        } finally {
            setLoading(false);
        }
    }, [router, fetchAppointments]);

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        if (doctorProfile?.id) {
            await fetchAppointments(doctorProfile.id);
        }
        setRefreshing(false);
    }, [doctorProfile, fetchAppointments]);

    useEffect(() => {
        fetchDoctorData();
    }, []);

    useEffect(() => {
        const doctorId = doctorProfile?.id;
        if (!doctorId) return;

        // Real-time subscription
        const channel = supabase
            .channel(`doctor_appointments_${doctorId}`)
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "appointments",
                    filter: `doctor_id=eq.${doctorId}`,
                },
                () => fetchAppointments(doctorId)
            )
            .subscribe();

        // Refresh every minute
        const interval = setInterval(() => {
            if (doctorId) fetchAppointments(doctorId);
        }, 60000);

        return () => {
            supabase.removeChannel(channel);
            clearInterval(interval);
        };
    }, [doctorProfile?.id, fetchAppointments]);

    const handleLogout = async () => {
        Alert.alert(
            "Confirm Logout",
            "Are you sure you want to log out?",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Logout",
                    style: "destructive",
                    onPress: async () => {
                        await supabase.auth.signOut();
                        router.replace("/doctorLogin");
                    },
                },
            ]
        );
    };

    const handleTelemedicinePress = () => {
        if (todaysVirtualAppointments.length === 0) {
            Alert.alert(
                "No Virtual Consultations",
                "You don't have any virtual appointments scheduled for today.",
                [{ text: "OK" }]
            );
        } else {
            setVirtualAppointmentsModalVisible(true);
        }
    };

    const quickStats: QuickStat[] = [
        {
            icon: "people",
            label: "Today's Patients",
            value: totalPatientsToday,
            color: "#4f1fc0",
            onPress: () => {},
        },
        {
            icon: "videocam",
            label: "Virtual Calls",
            value: virtualCallsToday,
            color: "#10b981",
            badge: todaysVirtualAppointments.filter(a => getTimeStatus(a.scheduled_at).canJoin).length,
            onPress: handleTelemedicinePress,
        },
        {
            icon: "flask",
            label: "Pending Labs",
            value: pendingResults,
            color: "#ff9800",
            onPress: () => Alert.alert("Lab Results", "Coming soon"),
        },
        {
            icon: "chatbubbles",
            label: "Messages",
            value: unreadMessages,
            color: "#3b82f6",
            onPress: () => Alert.alert("Messages", "Coming soon"),
        },
    ];

    const QuickStatCard = ({ stat }: { stat: QuickStat }) => (
        <TouchableOpacity
            style={[styles.statCard, isDark && styles.statCardDark]}
            onPress={stat.onPress}
            activeOpacity={0.7}
        >
            <View style={[styles.statIconContainer, { backgroundColor: stat.color + "20" }]}>
                <Ionicons name={stat.icon as any} size={24} color={stat.color} />
                {stat.badge !== undefined && stat.badge > 0 && (
                    <View style={[styles.statBadge, { backgroundColor: stat.color }]}>
                        <Text style={styles.statBadgeText}>{stat.badge}</Text>
                    </View>
                )}
            </View>
            <Text style={[styles.statValue, isDark && styles.textLight]}>{stat.value}</Text>
            <Text style={[styles.statLabel, isDark && styles.textMuted]}>{stat.label}</Text>
        </TouchableOpacity>
    );

    const FeatureCard = ({ icon, title, subtitle, color, onPress, badge }: any) => (
        <TouchableOpacity
            style={[styles.featureCard, isDark && styles.featureCardDark]}
            onPress={onPress}
            activeOpacity={0.7}
        >
            <View style={[styles.featureIcon, { backgroundColor: color + "20" }]}>
                <Ionicons name={icon} size={28} color={color} />
            </View>
            <View style={styles.featureText}>
                <Text style={[styles.featureTitle, isDark && styles.textLight]}>{title}</Text>
                <Text style={[styles.featureSubtitle, isDark && styles.textMuted]}>
                    {subtitle}
                </Text>
            </View>
            {badge && badge > 0 && (
                <View style={[styles.featureBadge, { backgroundColor: color }]}>
                    <Text style={styles.featureBadgeText}>{badge}</Text>
                </View>
            )}
            <Ionicons name="chevron-forward" size={20} color="#999" />
        </TouchableOpacity>
    );

    const AppointmentCard = ({ item }: { item: Appointment }) => {
        const isVirtual = item.type.toLowerCase() === "virtual";
        const time = new Date(item.scheduled_at).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
        });
        const timeStatus = isVirtual ? getTimeStatus(item.scheduled_at) : null;

        return (
            <TouchableOpacity
                style={[
                    styles.appointmentCard, 
                    isDark && styles.appointmentCardDark,
                    timeStatus?.canJoin && styles.appointmentCardActive
                ]}
                onPress={() => {
                    setSelectedAppointment(item);
                    setModalVisible(true);
                }}
                activeOpacity={0.7}
            >
                <View style={styles.appointmentTime}>
                    <Text style={[styles.timeText, isDark && styles.textLight]}>{time}</Text>
                    {timeStatus && (
                        <Text style={[
                            styles.timeStatusText, 
                            { color: timeStatus.canJoin ? '#10b981' : '#6b7280' }
                        ]}>
                            {timeStatus.text.split('(')[0].trim()}
                        </Text>
                    )}
                </View>
                <View style={styles.appointmentDetails}>
                    <Text style={[styles.patientName, isDark && styles.textLight]}>
                        {item.patients.first_name} {item.patients.last_name}
                    </Text>
                    <View style={styles.appointmentMeta}>
                        <View
                            style={[
                                styles.typeBadge,
                                { backgroundColor: isVirtual ? "#10b981" : "#3b82f6" },
                            ]}
                        >
                            <Ionicons
                                name={isVirtual ? "videocam" : "location"}
                                size={12}
                                color="#fff"
                            />
                            <Text style={styles.typeText}>{item.type}</Text>
                        </View>
                        {item.status !== 'scheduled' && (
                            <View style={[styles.statusTag, { backgroundColor: item.status === 'completed' ? '#28a745' : item.status === 'in_progress' ? '#3b82f6' : '#ffc107' }]}>
                                <Text style={styles.statusTagText}>{item.status.toUpperCase()}</Text>
                            </View>
                        )}
                    </View>
                </View>
                {isVirtual && timeStatus?.canJoin && (
                    <TouchableOpacity
                        style={[
                            styles.quickJoinBtn,
                            timeStatus.status === 'in_progress' && styles.quickJoinBtnLive
                        ]}
                        onPress={(e) => {
                            e.stopPropagation();
                            handleJoinCall(item.id);
                        }}
                    >
                        <Ionicons name="videocam" size={18} color="#fff" />
                    </TouchableOpacity>
                )}
                <Ionicons name="chevron-forward" size={20} color="#999" />
            </TouchableOpacity>
        );
    };

    if (loading) {
        return (
            <View style={[styles.center, isDark && styles.containerDark]}>
                <ActivityIndicator size="large" color="#4f1fc0" />
                <Text style={[styles.loadingText, isDark && styles.textLight]}>
                    Loading dashboard...
                </Text>
            </View>
        );
    }

    const getGreeting = () => {
        const hour = new Date().getHours();
        if (hour < 12) return "Good morning";
        if (hour < 17) return "Good afternoon";
        return "Good evening";
    };

    return (
        <SafeAreaView style={[styles.container, isDark && styles.containerDark]}>
            <Animated.ScrollView
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                        tintColor={isDark ? "#fff" : "#4f1fc0"}
                    />
                }
                style={{
                    opacity: fadeAnim,
                    transform: [{ translateY: slideAnim }],
                }}
            >
                {/* Header */}
                <View style={styles.header}>
                    <View>
                        <Text style={[styles.greeting, isDark && styles.textMuted]}>
                            {getGreeting()}
                        </Text>
                        <Text style={[styles.doctorName, isDark && styles.textLight]}>
                            Dr. {doctorProfile?.first_name} {doctorProfile?.last_name}
                        </Text>
                        <Text style={[styles.specialty, isDark && styles.textMuted]}>
                            {doctorProfile?.specialty}
                        </Text>
                    </View>
                    <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn}>
                        <Ionicons name="log-out-outline" size={24} color="#4f1fc0" />
                    </TouchableOpacity>
                </View>

                {/* Quick Stats Grid */}
                <View style={styles.statsGrid}>
                    {quickStats.map((stat, index) => (
                        <QuickStatCard key={index} stat={stat} />
                    ))}
                </View>

                {/* Main Features */}
                <View style={styles.section}>
                    <Text style={[styles.sectionTitle, isDark && styles.textLight]}>
                        Quick Actions
                    </Text>

                    <FeatureCard
                        icon="folder-open"
                        title="Patient Records (EHR)"
                        subtitle="Access electronic health records"
                        color="#4f1fc0"
                        onPress={() => router.push("patientList")}
                    />

                    <FeatureCard
                        icon="videocam"
                        title="Telemedicine"
                        subtitle={`${virtualCallsToday} virtual consultations today`}
                        color="#10b981"
                        badge={todaysVirtualAppointments.filter(a => getTimeStatus(a.scheduled_at).canJoin).length}
                        onPress={handleTelemedicinePress}
                    />

                    <FeatureCard
                        icon="medical"
                        title="AI Diagnosis Assistant"
                        subtitle="Get AI-powered suggestions"
                        color="#ff9800"
                        onPress={() => Alert.alert("AI Assistant", "Coming soon")}
                    />

                    <FeatureCard
                        icon="document-text"
                        title="Prescription Generator"
                        subtitle="Create and send prescriptions"
                        color="#e91e63"
                        onPress={() => Alert.alert("Prescriptions", "Coming soon")}
                    />

                    <FeatureCard
                        icon="flask"
                        title="Lab Requests & Results"
                        subtitle="Order tests and view results"
                        color="#00bcd4"
                        onPress={() => Alert.alert("Lab Tests", "Coming soon")}
                    />

                    <FeatureCard
                        icon="card"
                        title="Billing & Insurance"
                        subtitle="Submit claims and track payments"
                        color="#9c27b0"
                        onPress={() => Alert.alert("Billing", "Coming soon")}
                    />
                </View>

                {/* Today's Queue */}
                <View style={styles.section}>
                    <View style={styles.sectionHeader}>
                        <Text style={[styles.sectionTitle, isDark && styles.textLight]}>
                            Today's Schedule
                        </Text>
                        <Text style={[styles.queueCount, isDark && styles.textMuted]}>
                            {todaysAppointments.length} appointments
                        </Text>
                    </View>

                    {todaysAppointments.length === 0 ? (
                        <View style={[styles.emptyState, isDark && styles.emptyStateDark]}>
                            <Ionicons name="calendar-outline" size={48} color="#ccc" />
                            <Text style={[styles.emptyText, isDark && styles.textMuted]}>
                                No appointments scheduled for today
                            </Text>
                        </View>
                    ) : (
                        <FlatList
                            data={todaysAppointments}
                            keyExtractor={(item) => item.id}
                            renderItem={({ item }) => <AppointmentCard item={item} />}
                            scrollEnabled={false}
                            ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
                        />
                    )}
                </View>

                {/* Upcoming Appointments */}
                {upcomingAppointments.length > 0 && (
                    <View style={styles.section}>
                        <Text style={[styles.sectionTitle, isDark && styles.textLight]}>
                            Upcoming Appointments
                        </Text>
                        <FlatList
                            data={upcomingAppointments.slice(0, 5)}
                            keyExtractor={(item) => item.id}
                            renderItem={({ item }) => <AppointmentCard item={item} />}
                            scrollEnabled={false}
                            ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
                        />
                    </View>
                )}
            </Animated.ScrollView>

            {/* Appointment Details Modal */}
            {selectedAppointment && (
                <DoctorAppointmentDetailsModal
                    visible={modalVisible}
                    onClose={() => {
                        setModalVisible(false);
                        setSelectedAppointment(null);
                    }}
                    appointment={selectedAppointment}
                    onActionSuccess={() => {
                        if (doctorProfile?.id) {
                            fetchAppointments(doctorProfile.id);
                        }
                        setModalVisible(false);
                        setSelectedAppointment(null);
                    }}
                    onJoinCall={handleJoinCall}
                />
            )}

            {/* Virtual Appointments List Modal */}
            <VirtualAppointmentsListModal
                visible={virtualAppointmentsModalVisible}
                onClose={() => setVirtualAppointmentsModalVisible(false)}
                appointments={todaysVirtualAppointments}
                onJoinCall={handleJoinCall}
                isDark={isDark}
            />
        </SafeAreaView>
    );
}

// ====================================================================
// STYLES
// ====================================================================

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#f8f9fa",
    },
    containerDark: {
        backgroundColor: "#0a0e27",
    },
    center: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
    },
    loadingText: {
        marginTop: 12,
        color: "#666",
    },
    scrollContent: {
        padding: 20,
        paddingBottom: 40,
    },
    header: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "flex-start",
        marginBottom: 24,
    },
    greeting: {
        fontSize: 14,
        color: "#666",
    },
    doctorName: {
        fontSize: 28,
        fontWeight: "bold",
        color: "#1a1a1a",
        marginTop: 4,
    },
    specialty: {
        fontSize: 14,
        color: "#666",
        marginTop: 2,
    },
    logoutBtn: {
        padding: 8,
        backgroundColor: "#e0e7ff",
        borderRadius: 12,
    },
    statsGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "space-between",
        marginBottom: 24,
        gap: 12,
    },
    statCard: {
        width: (width - 64) / 2,
        backgroundColor: "#fff",
        borderRadius: 16,
        padding: 16,
        alignItems: "flex-start",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 4,
        elevation: 3,
    },
    statCardDark: {
        backgroundColor: "#1a1f3a",
        shadowColor: "#000",
    },
    statIconContainer: {
        width: 48,
        height: 48,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 12,
        position: 'relative',
    },
    statBadge: {
        position: 'absolute',
        top: -5,
        right: -5,
        minWidth: 20,
        height: 20,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 4,
    },
    statBadgeText: {
        color: '#fff',
        fontSize: 11,
        fontWeight: 'bold',
    },
    statValue: {
        fontSize: 28,
        fontWeight: "bold",
        color: "#1a1a1a",
    },
    statLabel: {
        fontSize: 13,
        color: "#666",
        marginTop: 4,
    },
    section: {
        marginBottom: 28,
    },
    sectionHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 16,
    },
    sectionTitle: {
        fontSize: 20,
        fontWeight: "bold",
        color: "#1a1a1a",
    },
    queueCount: {
        fontSize: 14,
        color: "#666",
    },
    featureCard: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#fff",
        borderRadius: 16,
        padding: 16,
        marginBottom: 10,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.06,
        shadowRadius: 3,
        elevation: 2,
    },
    featureCardDark: {
        backgroundColor: "#1a1f3a",
    },
    featureIcon: {
        width: 48,
        height: 48,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
        marginRight: 16,
    },
    featureText: {
        flex: 1,
    },
    featureTitle: {
        fontSize: 16,
        fontWeight: "600",
        color: "#1a1a1a",
        marginBottom: 2,
    },
    featureSubtitle: {
        fontSize: 13,
        color: "#666",
    },
    featureBadge: {
        minWidth: 24,
        height: 24,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 10,
        paddingHorizontal: 6,
    },
    featureBadgeText: {
        color: '#fff',
        fontSize: 12,
        fontWeight: 'bold',
    },
    appointmentCard: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#fff",
        borderRadius: 16,
        padding: 16,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.06,
        shadowRadius: 3,
        elevation: 2,
        borderLeftWidth: 4,
        borderLeftColor: '#e5e7eb',
    },
    appointmentCardActive: {
        borderLeftColor: '#10b981',
        backgroundColor: '#f0fdf4',
    },
    appointmentCardDark: {
        backgroundColor: "#1a1f3a",
        borderLeftColor: '#374151',
    },
    appointmentTime: {
        marginRight: 16,
        alignItems: 'center',
        width: 70,
    },
    timeText: {
        fontSize: 16,
        fontWeight: "bold",
        color: "#1a1a1a",
    },
    timeStatusText: {
        fontSize: 10,
        marginTop: 4,
        fontWeight: '600',
    },
    appointmentDetails: {
        flex: 1,
    },
    patientName: {
        fontSize: 16,
        fontWeight: "600",
        color: "#1a1a1a",
        marginBottom: 4,
    },
    appointmentMeta: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    typeBadge: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 12,
        gap: 4,
    },
    typeText: {
        color: "#fff",
        fontSize: 11,
        fontWeight: "600",
        textTransform: "uppercase",
    },
    statusTag: {
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 12,
    },
    statusTagText: {
        fontSize: 10,
        color: '#fff',
        fontWeight: 'bold',
    },
    quickJoinBtn: {
        backgroundColor: '#10b981',
        width: 40,
        height: 40,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
        marginLeft: 10,
        shadowColor: '#10b981',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
        elevation: 3,
    },
    quickJoinBtnLive: {
        backgroundColor: '#3b82f6',
        shadowColor: '#3b82f6',
    },
    emptyState: {
        alignItems: "center",
        justifyContent: "center",
        padding: 40,
        backgroundColor: "#fff",
        borderRadius: 16,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.06,
        shadowRadius: 3,
        elevation: 2,
    },
    emptyStateDark: {
        backgroundColor: "#1a1f3a",
    },
    emptyText: {
        marginTop: 12,
        fontSize: 14,
        color: "#999",
        textAlign: 'center',
    },
    textLight: {
        color: "#fff",
    },
    textMuted: {
        color: "#999",
    },
});

// ====================================================================
// MODAL STYLES
// ====================================================================

const modalStyles = StyleSheet.create({
    modalOverlay: {
        flex: 1,
        backgroundColor: "rgba(0, 0, 0, 0.6)",
        justifyContent: "flex-end",
    },
    modalContent: {
        backgroundColor: "#fff",
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        maxHeight: "85%",
        padding: 20,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        elevation: 8,
    },
    modalContentDark: {
        backgroundColor: "#1a1f3a",
    },
    modalHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "flex-start",
        marginBottom: 20,
        paddingBottom: 15,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f0',
    },
    modalTitle: {
        fontSize: 24,
        fontWeight: "bold",
        color: "#1a1a1a",
    },
    modalSubtitle: {
        fontSize: 14,
        color: "#666",
        marginTop: 4,
    },
    closeBtn: {
        padding: 5,
    },
    listContainer: {
        paddingVertical: 10,
    },
    appointmentItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        backgroundColor: '#f9fafb',
        borderRadius: 16,
        padding: 16,
        borderLeftWidth: 5,
        position: 'relative',
        overflow: 'hidden',
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.06,
        shadowRadius: 3,
        elevation: 2,
    },
    appointmentItemDark: {
        backgroundColor: '#252b42',
    },
    glowEffect: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        borderRadius: 16,
    },
    itemLeft: {
        flex: 1,
        marginRight: 15,
        zIndex: 1,
    },
    timeContainer: {
        flexDirection: 'column',
        marginBottom: 8,
        gap: 6,
    },
    timeWithIcon: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    itemTime: {
        fontSize: 18,
        fontWeight: 'bold',
    },
    statusBadge: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
        alignSelf: 'flex-start',
    },
    statusText: {
        fontSize: 12,
        fontWeight: 'bold',
    },
    itemPatient: {
        fontSize: 16,
        fontWeight: '600',
        color: '#1a1a1a',
        marginBottom: 6,
    },
    metaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    meetingInfo: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
    },
    meetingUrl: {
        fontSize: 12,
        fontWeight: '500',
    },
    liveIndicator: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#ef444420',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 8,
        gap: 5,
    },
    liveDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: '#ef4444',
    },
    liveText: {
        fontSize: 11,
        fontWeight: 'bold',
        color: '#ef4444',
    },
    joinButton: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderRadius: 12,
        zIndex: 1,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 3,
    },
    joinButtonReady: {
        backgroundColor: '#10b981',
    },
    joinButtonInProgress: {
        backgroundColor: '#3b82f6',
    },
    joinButtonDisabled: {
        backgroundColor: '#9ca3af',
        opacity: 0.6,
    },
    joinButtonText: {
        color: '#fff',
        fontWeight: 'bold',
        marginLeft: 6,
        fontSize: 14,
    },
    emptyState: {
        alignItems: 'center',
        padding: 50,
        backgroundColor: '#f9fafb',
        borderRadius: 16,
    },
    emptyTitle: {
        fontSize: 18,
        fontWeight: '600',
        marginTop: 15,
        color: '#1a1a1a',
    },
    emptyText: {
        color: "#666",
        marginTop: 8,
        textAlign: 'center',
        fontSize: 14,
    },
    textLight: {
        color: "#fff",
    },
    textMuted: {
        color: "#9ca3af",
    },
});