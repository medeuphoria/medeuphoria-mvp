// PatientDashboard.tsx - Updated with Virtual Appointments Modal

import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Image,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    useColorScheme,
    View
} from "react-native";

import Logo from "../../assets/images/Logo.jpg";
import FooterNav from "../../components/footer";
import MedHistoryModal from "../../components/medHistoryModal";
import VirtualAppointmentsModal from "../../components/virtualAppointmentModal";
import { supabase } from "../../lib/supabase";

type PatientProfile = {
    id: string;
    auth_id: string;
    first_name: string;
    last_name: string;
    email: string;
};


// Keep DoctorProfile as is:
type DoctorProfile = {
    first_name: string;
    last_name: string;
    specialty: string;
};

type Appointment = {
    id: string;
    scheduled_at: string;
    type: string;
    status: string;
    meeting_url: string | null;
    // CRITICAL FIX: Change 'doctors' to expect an ARRAY of DoctorProfile objects
    doctors: DoctorProfile[];
};

export default function PatientDashboard() {
    const router = useRouter();
    const scheme = useColorScheme();
    const isDark = scheme === "dark";

    const [patientProfile, setPatientProfile] = useState<PatientProfile | null>(null);
    const [appointments, setAppointments] = useState<Appointment[]>([]);
    const [loading, setLoading] = useState(true);
    const [virtualAppointments, setVirtualAppointments] = useState<Appointment[]>([]); // NEW
    const [loadingMeetingUrl, setLoadingMeetingUrl] = useState(false);

    // Modal states
    const [showHistoryModal, setShowHistoryModal] = useState(false);
    const [showVirtualModal, setShowVirtualModal] = useState(false); // NEW

    const fetchUserData = useCallback(async () => {
        setLoading(true);
        setLoadingMeetingUrl(true);

        try {
            const {
                data: { user },
                error: userError,
            } = await supabase.auth.getUser();

            if (userError || !user) {
                Alert.alert("Authentication Error", "Please log in again.");
                router.replace("/patientLogin");
                return;
            }

            const { data: profileData, error: profileError } = await supabase
                .from("patients")
                .select("id, auth_id, first_name, last_name, email")
                .eq("auth_id", user.id)
                .single();

            if (profileError) {
                Alert.alert("Error", "Could not load your profile.");
                return;
            }

            setPatientProfile(profileData);

            
            const now = new Date().toISOString();
            const { data: apptData } = await supabase
                .from("appointments")
                .select(`
                    id, scheduled_at, type, status, meeting_url, patient_id,
                    doctors (first_name, last_name, specialty)
                `)
                .eq("patient_id", profileData.id) 
                .gte("scheduled_at", now)
                .neq("status", "cancelled")
                .order("scheduled_at", { ascending: true });

        // In fetchUserData function, after getting apptData:
        if (apptData) {
            console.log('Raw appointment data:', JSON.stringify(apptData, null, 2));
            
            const allAppointments = apptData as Appointment[];
            setAppointments(allAppointments);
            
            // Debug: Log what we're filtering
            allAppointments.forEach(appt => {
                console.log(`Appointment ${appt.id}: type="${appt.type}" (trimmed: "${appt.type?.trim()}")`);
            });
            
            const virtualAppts = allAppointments.filter(
                (appt) => appt.type && appt.type.toLowerCase().trim() === 'virtual'
            );
            
            console.log(`Found ${virtualAppts.length} virtual appointments`);
            setVirtualAppointments(virtualAppts);
        }
        } catch (error: any) {
            Alert.alert("Error", "An unexpected error occurred.");
        } finally {
            setLoading(false);
            setLoadingMeetingUrl(false);
        }
    }, [router]);

    useEffect(() => {
        fetchUserData();

        const channel = supabase
            .channel("dashboard_appointments_changes")
            .on(
                "postgres_changes",
                { event: "*", schema: "public", table: "appointments" },
                () => fetchUserData()
            )
            .subscribe();

        return () => supabase.removeChannel(channel);
    }, [fetchUserData]);

    // NEW: Updated handler
    const handleTelemedicinePress = () => {
        if (loadingMeetingUrl) {
            Alert.alert("Please Wait", "Checking your meetings...");
            return;
        }
        
        if (virtualAppointments.length === 0) {
            Alert.alert(
                "No Virtual Appointments", 
                "You don't have any upcoming virtual consultations scheduled.",
                [
                    { text: "OK", style: "default" },
                    { 
                        text: "Book Appointment", 
                        onPress: () => router.push("/appointments")
                    }
                ]
            );
            return;
        }
        
        // Open modal to select appointment
        setShowVirtualModal(true);
    };

    // NEW: Handler for joining call
    const handleJoinCall = (appointmentId: string) => {
        router.push({
            pathname: '/videoCall',
            params: { 
                appointmentId,
                isDoctor: 'false'
            }
        });
    };

    const FeatureCard = ({ icon, color, title, subtitle, onPress, loading, badge }: any) => (
        <TouchableOpacity
            style={[styles.featureCard, isDark && styles.cardDark]}
            onPress={onPress}
            disabled={loading}
        >
            <View style={[styles.cardIconContainer, { backgroundColor: color }]}>
                {loading ? (
                    <ActivityIndicator size="small" color="#fff" />
                ) : (
                    <Ionicons name={icon} size={24} color="#fff" />
                )}
                {badge !== undefined && badge > 0 && (
                    <View style={styles.badge}>
                        <Text style={styles.badgeText}>{badge}</Text>
                    </View>
                )}
            </View>
            <View style={styles.cardTextContainer}>
                <Text style={[styles.cardTitle, isDark && styles.textLight]}>{title}</Text>
                <Text style={[styles.cardSubtitle, isDark && styles.textMuted]}>
                    {subtitle}
                </Text>
            </View>
        </TouchableOpacity>
    );

    const AppointmentCard = ({ appt }: { appt: Appointment }) => {
    const isUpcoming = new Date(appt.scheduled_at) > new Date();
    if (!isUpcoming || appt.status === "cancelled") return null;

    // FIX: Safely extract the doctor object from the array
    const doctor = appt.doctors?.[0];
    if (!doctor) return null; // Don't render if doctor data is missing

    const statusColor = appt.type.toLowerCase() === "virtual" ? "#3b82f6" : "#10b981";

    return (
        <View style={[styles.appointmentCard, isDark && styles.cardDark]}>
            <View style={[styles.avatar, { backgroundColor: statusColor }]}>
                {/* Use the extracted doctor object */}
                <Text style={styles.avatarText}>{doctor.last_name?.[0] || "?"}</Text>
            </View>
            <View style={styles.apptDetailsContainer}>
                <Text style={[styles.apptDoctor, isDark && styles.textLight]}>
                    {/* Use the extracted doctor object */}
                    Dr. {doctor.first_name} {doctor.last_name}
                </Text>
                <Text style={[styles.apptSpecialty, isDark && styles.textMuted]}>
                    {doctor.specialty}
                </Text>
                    <Text style={[styles.apptDate, isDark && styles.textMuted]}>
                        {new Date(appt.scheduled_at).toLocaleDateString()}{" "}
                        {new Date(appt.scheduled_at).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                        })}
                    </Text>
                </View>
                <View style={[styles.apptTypeBadge, { backgroundColor: statusColor + "30" }]}>
                    <Text style={[styles.apptTypeText, { color: statusColor }]}>
                        {appt.type}
                    </Text>
                </View>
            </View>
        );
    };

    if (loading) {
        return (
            <View style={[styles.container, styles.center]}>
                <ActivityIndicator size="large" color="#3b82f6" />
                <Text style={[{ marginTop: 10 }, isDark && styles.textLight]}>
                    Loading dashboard...
                </Text>
            </View>
        );
    }

    return (
        <SafeAreaView style={[styles.container, isDark && styles.containerDark]}>
            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
                {/* HEADER */}
                <View style={[styles.header, isDark && styles.headerDark]}>
                    <View style={styles.headerProfile}>
                        <Image source={Logo} style={styles.logo} />
                        <View style={{ marginLeft: 10 }}>
                            <Text style={[styles.welcomeText, isDark && styles.textMuted]}>
                                Welcome back,
                            </Text>
                            <Text style={[styles.fullName, isDark && styles.textLight]}>
                                {patientProfile?.first_name || "Patient"}
                            </Text>
                        </View>
                    </View>
                    <TouchableOpacity style={styles.iconBtn}>
                        <Ionicons
                            name="notifications-outline"
                            size={24}
                            color={isDark ? "#fff" : "#111"}
                        />
                    </TouchableOpacity>
                </View>

                {/* FEATURE CARDS */}
                <View style={styles.actionsGrid}>
                    <FeatureCard
                        icon="calendar-outline"
                        color="#3b82f6"
                        title="Appointments"
                        subtitle="Book & manage consultations"
                        onPress={() => router.push("/appointments")}
                    />
                    <FeatureCard
                        icon="document-text-outline"
                        color="#8b5cf6"
                        title="Medical History"
                        subtitle="Access your EHR"
                        onPress={() => setShowHistoryModal(true)}
                    />
                    <FeatureCard
                        icon={virtualAppointments.length > 0 ? "videocam" : "videocam-outline"}
                        color="#10b981"
                        title="Telemedicine"
                        subtitle={
                            virtualAppointments.length > 0 
                                ? `${virtualAppointments.length} virtual ${virtualAppointments.length === 1 ? 'meeting' : 'meetings'}`
                                : "No virtual meetings"
                        }
                        onPress={handleTelemedicinePress}
                        loading={loadingMeetingUrl}
                        badge={virtualAppointments.length}
                    />
                </View>

                {/* UPCOMING APPOINTMENTS */}
                <View style={{ marginTop: 24 }}>
                    <View style={styles.sectionHeader}>
                        <Text style={[styles.sectionTitle, isDark && styles.textLight]}>
                            Upcoming Appointments
                        </Text>
                    </View>
                    {appointments.length === 0 ? (
                        <Text style={[styles.sectionMuted, isDark && styles.textMuted]}>
                            No upcoming appointments.
                        </Text>
                    ) : (
                        <FlatList
                            data={appointments.slice(0, 3)}
                            keyExtractor={(item) => item.id}
                            renderItem={({ item }) => <AppointmentCard appt={item} />}
                            ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
                            style={{ marginTop: 12 }}
                        />
                    )}
                </View>
            </ScrollView>

            {/* FOOTER NAV */}
            <FooterNav />

            {/* MODALS */}
            {patientProfile && (
                <><MedHistoryModal
                        visible={showHistoryModal}
                        onClose={() => setShowHistoryModal(false)}
                        patientId={patientProfile.id}
                    />
                    
                    <VirtualAppointmentsModal
                        visible={showVirtualModal}
                        onClose={() => setShowVirtualModal(false)}
                        appointments={virtualAppointments}
                        onJoinCall={handleJoinCall}
                    />
                </>
            )}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: "#f9fafb" },
    containerDark: { backgroundColor: "#0f172a" },
    center: { justifyContent: "center", alignItems: "center", flex: 1 },
    scrollContent: { paddingBottom: 80 },
    header: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 16,
        paddingVertical: 16,
        backgroundColor: "#fff",
        borderBottomWidth: 1,
        borderBottomColor: "#e5e7eb",
    },
    headerDark: { backgroundColor: "#1e293b", borderBottomColor: "#334155" },
    headerProfile: { flexDirection: "row", alignItems: "center" },
    logo: { width: 44, height: 44, borderRadius: 22 },
    welcomeText: { fontSize: 13, color: "#6b7280" },
    fullName: { fontSize: 18, fontWeight: "700", color: "#111" },
    iconBtn: { padding: 8 },
    actionsGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "space-between",
        paddingHorizontal: 16,
        paddingTop: 20,
        gap: 12,
    },
    featureCard: {
        width: "48%",
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#fff",
        borderRadius: 16,
        padding: 16,
        shadowColor: "#000",
        shadowOpacity: 0.05,
        shadowRadius: 6,
        elevation: 2,
    },
    cardDark: { backgroundColor: "#1e293b" },
    cardIconContainer: {
        width: 44,
        height: 44,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
        marginRight: 12,
        position: 'relative',
    },
    badge: {
        position: 'absolute',
        top: -4,
        right: -4,
        backgroundColor: '#ef4444',
        borderRadius: 10,
        minWidth: 20,
        height: 20,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 4,
    },
    badgeText: {
        color: '#fff',
        fontSize: 11,
        fontWeight: '700',
    },
    cardTextContainer: { flex: 1 },
    cardTitle: { fontSize: 15, fontWeight: "700", color: "#111" },
    cardSubtitle: { fontSize: 13, color: "#6b7280", marginTop: 2 },
    sectionHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingHorizontal: 16,
    },
    sectionTitle: { fontSize: 16, fontWeight: "700", color: "#111" },
    sectionMuted: { color: "#6b7280", marginTop: 10, textAlign: "center" },
    appointmentCard: {
        flexDirection: "row",
        alignItems: "center",
        padding: 16,
        borderRadius: 16,
        marginHorizontal: 16,
        backgroundColor: "#fff",
        shadowColor: "#000",
        shadowOpacity: 0.05,
        shadowRadius: 6,
        elevation: 2,
    },
    avatar: {
        width: 42,
        height: 42,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
    },
    avatarText: { color: "#fff", fontWeight: "700", fontSize: 16 },
    apptDetailsContainer: { flex: 1, marginLeft: 12 },
    apptDoctor: { fontSize: 16, fontWeight: "700", color: "#111" },
    apptSpecialty: { fontSize: 13, color: "#6b7280" },
    apptDate: { fontSize: 12, color: "#6b7280", marginTop: 4 },
    apptTypeBadge: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
    },
    apptTypeText: {
        fontSize: 11,
        fontWeight: "700",
        textTransform: "uppercase",
    },
    textLight: { color: "#fff" },
    textMuted: { color: "#9ca3af" },
});