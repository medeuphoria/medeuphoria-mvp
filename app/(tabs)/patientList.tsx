// patientList.tsx - REVAMPED Advanced UI

import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Animated,
    Dimensions,
    FlatList,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
    useColorScheme,
} from "react-native";
import PatientModal from "../../components/patientModal";
import { supabase } from "../../lib/supabase";

const { width } = Dimensions.get('window');

type RiskLevel = "Low" | "Moderate" | "High";

type Patient = {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
    gender: string | null;
    health_score: number;
    risk_level: RiskLevel;
    chronic_conditions: string[];
    last_visit: string | null;
};

type Stat = {
    label: string;
    value: number | string;
    color: string;
    icon: keyof typeof Ionicons.glyphMap;
};

const getRiskLevel = (score: number): RiskLevel => {
    if (score <= 30) return "High";
    if (score <= 70) return "Moderate";
    return "Low";
};

const getRiskColor = (level: RiskLevel, isDark: boolean) => {
    switch (level) {
        case "High":
            return isDark ? "#ff6b9d" : "#ef4444";
        case "Moderate":
            return isDark ? "#ffb74d" : "#f59e0b";
        default:
            return isDark ? "#4ade80" : "#10b981";
    }
};

// Animated Stat Card
const StatCard = ({ stat, isDark, delay }: { stat: Stat; isDark: boolean; delay: number }) => {
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideAnim = useRef(new Animated.Value(20)).current;

    useEffect(() => {
        Animated.parallel([
            Animated.timing(fadeAnim, {
                toValue: 1,
                duration: 600,
                delay,
                useNativeDriver: true,
            }),
            Animated.timing(slideAnim, {
                toValue: 0,
                duration: 600,
                delay,
                useNativeDriver: true,
            }),
        ]).start();
    }, []);

    return (
        <Animated.View
            style={[
                styles.statCard,
                isDark && styles.statCardDark,
                {
                    opacity: fadeAnim,
                    transform: [{ translateY: slideAnim }],
                },
            ]}
        >
            <View style={[styles.statIconContainer, { backgroundColor: stat.color + '15' }]}>
                <Ionicons name={stat.icon} size={20} color={stat.color} />
            </View>
            <Text style={[styles.statValue, isDark && styles.textLight]}>{stat.value}</Text>
            <Text style={[styles.statLabel, isDark && styles.textMuted]}>{stat.label}</Text>
        </Animated.View>
    );
};

// Patient Card Component
const PatientCard = ({ patient, isDark, onPress }: { patient: Patient; isDark: boolean; onPress: () => void }) => {
    const riskColor = getRiskColor(patient.risk_level, isDark);
    
    return (
        <TouchableOpacity
            style={[styles.patientCard, isDark && styles.patientCardDark]}
            onPress={onPress}
            activeOpacity={0.7}
        >
            <View style={styles.patientCardHeader}>
                <View style={styles.patientAvatarContainer}>
                    <View style={[styles.patientAvatar, { backgroundColor: riskColor + '20' }]}>
                        <Text style={[styles.patientAvatarText, { color: riskColor }]}>
                            {patient.first_name[0]}{patient.last_name[0]}
                        </Text>
                    </View>
                </View>
                <View style={styles.patientInfo}>
                    <Text style={[styles.patientName, isDark && styles.textLight]}>
                        {patient.first_name} {patient.last_name}
                    </Text>
                    <View style={styles.patientMetaRow}>
                        <View style={[styles.healthScoreBadge, { backgroundColor: riskColor + '20' }]}>
                            <Ionicons name="pulse" size={12} color={riskColor} />
                            <Text style={[styles.healthScoreText, { color: riskColor }]}>
                                {patient.health_score}
                            </Text>
                        </View>
                        <View style={[styles.riskBadge, { backgroundColor: riskColor + '20' }]}>
                            <Text style={[styles.riskText, { color: riskColor }]}>
                                {patient.risk_level} Risk
                            </Text>
                        </View>
                    </View>
                </View>
            </View>

            <View style={styles.patientCardBody}>
                <View style={styles.infoItem}>
                    <Ionicons name="mail-outline" size={16} color={isDark ? '#9ca3af' : '#6b7280'} />
                    <Text style={[styles.infoItemText, isDark && styles.textMuted]} numberOfLines={1}>
                        {patient.email}
                    </Text>
                </View>
                {patient.gender && (
                    <View style={styles.infoItem}>
                        <Ionicons name="person-outline" size={16} color={isDark ? '#9ca3af' : '#6b7280'} />
                        <Text style={[styles.infoItemText, isDark && styles.textMuted]}>
                            {patient.gender}
                        </Text>
                    </View>
                )}
            </View>

            {patient.chronic_conditions.length > 0 && (
                <View style={styles.conditionsContainer}>
                    <View style={styles.conditionsHeader}>
                        <Ionicons name="medical-outline" size={14} color={isDark ? '#9ca3af' : '#6b7280'} />
                        <Text style={[styles.conditionsLabel, isDark && styles.textMuted]}>
                            Chronic Conditions
                        </Text>
                    </View>
                    <View style={styles.conditionsChips}>
                        {patient.chronic_conditions.slice(0, 2).map((condition, idx) => (
                            <View key={idx} style={[styles.conditionChip, isDark && styles.conditionChipDark]}>
                                <Text style={[styles.conditionChipText, isDark && styles.textMuted]} numberOfLines={1}>
                                    {condition}
                                </Text>
                            </View>
                        ))}
                        {patient.chronic_conditions.length > 2 && (
                            <View style={[styles.conditionChip, isDark && styles.conditionChipDark]}>
                                <Text style={[styles.conditionChipText, isDark && styles.textMuted]}>
                                    +{patient.chronic_conditions.length - 2}
                                </Text>
                            </View>
                        )}
                    </View>
                </View>
            )}

            <View style={styles.patientCardFooter}>
                <View style={styles.lastVisitContainer}>
                    <Ionicons name="time-outline" size={14} color={isDark ? '#9ca3af' : '#6b7280'} />
                    <Text style={[styles.lastVisitText, isDark && styles.textMuted]}>
                        {patient.last_visit 
                            ? `Last visit: ${new Date(patient.last_visit).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
                            : "No visits yet"
                        }
                    </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={riskColor} />
            </View>
        </TouchableOpacity>
    );
};

export default function PatientListScreen() {
    const router = useRouter();
    const scheme = useColorScheme();
    const isDark = scheme === "dark";

    const [patients, setPatients] = useState<Patient[]>([]);
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState<Stat[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [filter, setFilter] = useState<"All" | "Recent" | "High-Risk">("All");

    const [isModalVisible, setIsModalVisible] = useState(false);
    const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);

    const handlePatientPress = (patientId: string) => {
        setSelectedPatientId(patientId);
        setIsModalVisible(true);
    };

    const handleCloseModal = () => {
        setIsModalVisible(false);
        setSelectedPatientId(null);
    };

    useEffect(() => {
        const fetchPatientsForDoctor = async () => {
            try {
                setLoading(true);

                const { data: { user } } = await supabase.auth.getUser();
                if (!user) {
                    Alert.alert("Error", "Not logged in");
                    return;
                }

                const { data: doctorData, error: docError } = await supabase
                    .from("doctors")
                    .select("id")
                    .eq("auth_id", user.id)
                    .single();

                if (docError || !doctorData) throw docError;

                const doctorId = doctorData.id;

                const { data: apptData, error: apptError } = await supabase
                    .from("appointments")
                    .select(`
                        patient_id,
                        scheduled_at,
                        patients (
                            id,
                            first_name,
                            last_name,
                            email,
                            gender,
                            health_score
                        )
                    `)
                    .eq("doctor_id", doctorId)
                    .eq("status", "completed")
                    .order("scheduled_at", { ascending: false });

                if (apptError) throw apptError;

                const patientMap: Record<string, Patient> = {};
                apptData?.forEach((appt) => {
                    if (!appt.patients) return;
                    const p = appt.patients;

                    if (!patientMap[p.id]) {
                        patientMap[p.id] = {
                            ...p,
                            risk_level: getRiskLevel(p.health_score || 0),
                            chronic_conditions: [],
                            last_visit: appt.scheduled_at,
                        };
                    } else {
                        if (
                            appt.scheduled_at &&
                            new Date(appt.scheduled_at) > new Date(patientMap[p.id].last_visit || 0)
                        ) {
                            patientMap[p.id].last_visit = appt.scheduled_at;
                        }
                    }
                });

                const { data: recordData } = await supabase
                    .from("health_records")
                    .select("patient_id, record_type, details");

                recordData?.forEach((r) => {
                    if (r.record_type === "chronic_condition" && patientMap[r.patient_id]) {
                        if (!patientMap[r.patient_id].chronic_conditions) 
                            patientMap[r.patient_id].chronic_conditions = [];
                        patientMap[r.patient_id].chronic_conditions.push(r.details?.name || "Condition");
                    }
                });

                const mapped = Object.values(patientMap);
                setPatients(mapped);

                const totalPatients = mapped.length;
                const highRisk = mapped.filter((p) => p.risk_level === "High").length;
                const moderateRisk = mapped.filter((p) => p.risk_level === "Moderate").length;
                const recentVisits = mapped.filter(
                    (p) => p.last_visit && new Date(p.last_visit) > new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
                ).length;

                setStats([
                    { label: "Total Patients", value: totalPatients, color: "#3b82f6", icon: "people-outline" },
                    { label: "High Risk", value: highRisk, color: "#ef4444", icon: "alert-circle-outline" },
                    { label: "Moderate Risk", value: moderateRisk, color: "#f59e0b", icon: "warning-outline" },
                    { label: "Recent Visits", value: recentVisits, color: "#10b981", icon: "calendar-outline" },
                ]);

            } catch (err: any) {
                console.error("Error fetching patients:", err);
                Alert.alert("Error", "Could not fetch patients");
            } finally {
                setLoading(false);
            }
        };

        fetchPatientsForDoctor();
    }, []);

    const filteredPatients = patients.filter((patient) => {
        const matchesSearch = `${patient.first_name} ${patient.last_name} ${patient.email}`
            .toLowerCase()
            .includes(searchQuery.toLowerCase());
        const matchesFilter =
            filter === "All" ||
            (filter === "Recent" && patient.last_visit && 
                new Date(patient.last_visit) > new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)) ||
            (filter === "High-Risk" && patient.risk_level === "High");
        return matchesSearch && matchesFilter;
    });

    if (loading) {
        return (
            <View style={[styles.loadingContainer, isDark && styles.loadingContainerDark]}>
                <ActivityIndicator size="large" color="#3b82f6" />
                <Text style={[styles.loadingText, isDark && styles.textMuted]}>
                    Loading patients...
                </Text>
            </View>
        );
    }

    return (
        <SafeAreaView style={[styles.container, isDark && styles.containerDark]}>
            {/* Header */}
            <View style={[styles.header, isDark && styles.headerDark]}>
                <View style={styles.headerLeft}>
                    <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                        <Ionicons name="chevron-back" size={28} color={isDark ? "#fff" : "#1f2937"} />
                    </TouchableOpacity>
                    <View>
                        <Text style={[styles.headerTitle, isDark && styles.textLight]}>
                            Patient Records
                        </Text>
                        <Text style={[styles.headerSubtitle, isDark && styles.textMuted]}>
                            Electronic Health Records
                        </Text>
                    </View>
                </View>
            </View>

            <ScrollView 
                style={styles.scrollView}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                {/* Stats Section */}
                <View style={styles.section}>
                    <Text style={[styles.sectionTitle, isDark && styles.textLight]}>Overview</Text>
                    <View style={styles.statsGrid}>
                        {stats.map((stat, index) => (
                            <StatCard key={index} stat={stat} isDark={isDark} delay={index * 100} />
                        ))}
                    </View>
                </View>

                {/* Search Section */}
                <View style={styles.section}>
                    <View style={[styles.searchBar, isDark && styles.searchBarDark]}>
                        <Ionicons name="search-outline" size={20} color={isDark ? '#9ca3af' : '#6b7280'} />
                        <TextInput
                            style={[styles.searchInput, isDark && styles.textLight]}
                            placeholder="Search patients by name or email..."
                            placeholderTextColor={isDark ? '#6b7280' : '#9ca3af'}
                            value={searchQuery}
                            onChangeText={setSearchQuery}
                        />
                        {searchQuery.length > 0 && (
                            <TouchableOpacity onPress={() => setSearchQuery("")}>
                                <Ionicons name="close-circle" size={20} color={isDark ? '#6b7280' : '#9ca3af'} />
                            </TouchableOpacity>
                        )}
                    </View>

                    {/* Filter Chips */}
                    <ScrollView 
                        horizontal 
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.filterChipsContainer}
                    >
                        {(["All", "Recent", "High-Risk"] as const).map((option) => (
                            <TouchableOpacity
                                key={option}
                                style={[
                                    styles.filterChip,
                                    filter === option && styles.filterChipActive,
                                    isDark && styles.filterChipDark,
                                    filter === option && isDark && styles.filterChipActiveDark,
                                ]}
                                onPress={() => setFilter(option)}
                            >
                                <Text
                                    style={[
                                        styles.filterChipText,
                                        filter === option && styles.filterChipTextActive,
                                        isDark && styles.textMuted,
                                        filter === option && isDark && styles.textLight,
                                    ]}
                                >
                                    {option}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </ScrollView>
                </View>

                {/* Patient List Section */}
                <View style={styles.section}>
                    <View style={styles.listHeader}>
                        <Text style={[styles.sectionTitle, isDark && styles.textLight]}>
                            Patients
                        </Text>
                        <Text style={[styles.patientCount, isDark && styles.textMuted]}>
                            {filteredPatients.length} {filteredPatients.length === 1 ? 'patient' : 'patients'}
                        </Text>
                    </View>

                    {filteredPatients.length === 0 ? (
                        <View style={[styles.emptyState, isDark && styles.emptyStateDark]}>
                            <Ionicons 
                                name={searchQuery ? "search-outline" : "people-outline"} 
                                size={64} 
                                color={isDark ? '#4b5563' : '#d1d5db'} 
                            />
                            <Text style={[styles.emptyTitle, isDark && styles.textLight]}>
                                {searchQuery ? "No patients found" : "No patients yet"}
                            </Text>
                            <Text style={[styles.emptyText, isDark && styles.textMuted]}>
                                {searchQuery 
                                    ? "Try adjusting your search or filters"
                                    : "Patients will appear here after completed consultations"
                                }
                            </Text>
                        </View>
                    ) : (
                        <FlatList
                            data={filteredPatients}
                            keyExtractor={(item) => item.id}
                            renderItem={({ item }) => (
                                <PatientCard 
                                    patient={item} 
                                    isDark={isDark} 
                                    onPress={() => handlePatientPress(item.id)} 
                                />
                            )}
                            scrollEnabled={false}
                            ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
                            contentContainerStyle={styles.listContent}
                        />
                    )}
                </View>
            </ScrollView>

            {/* Patient Modal */}
            {selectedPatientId && (
                <PatientModal
                    isVisible={isModalVisible}
                    patientId={selectedPatientId}
                    onClose={handleCloseModal}
                />
            )}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#f9fafb",
    },
    containerDark: {
        backgroundColor: "#0f172a",
    },
    loadingContainer: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "#f9fafb",
    },
    loadingContainerDark: {
        backgroundColor: "#0f172a",
    },
    loadingText: {
        marginTop: 16,
        fontSize: 15,
        color: "#6b7280",
    },
    header: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingHorizontal: 16,
        paddingVertical: 12,
        backgroundColor: "#fff",
        borderBottomWidth: 1,
        borderBottomColor: "#e5e7eb",
    },
    headerDark: {
        backgroundColor: "#1e293b",
        borderBottomColor: "#334155",
    },
    headerLeft: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
    },
    backButton: {
        padding: 4,
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: "700",
        color: "#1f2937",
    },
    headerSubtitle: {
        fontSize: 13,
        color: "#6b7280",
        marginTop: 2,
    },
    scrollView: {
        flex: 1,
    },
    scrollContent: {
        padding: 16,
        paddingBottom: 32,
    },
    section: {
        marginBottom: 24,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: "700",
        color: "#1f2937",
        marginBottom: 16,
    },
    statsGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 12,
    },
    statCard: {
        flex: 1,
        minWidth: (width - 44) / 2,
        backgroundColor: "#fff",
        borderRadius: 16,
        padding: 16,
        alignItems: "center",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
        elevation: 1,
    },
    statCardDark: {
        backgroundColor: "#1e293b",
    },
    statIconContainer: {
        width: 48,
        height: 48,
        borderRadius: 12,
        justifyContent: "center",
        alignItems: "center",
        marginBottom: 12,
    },
    statValue: {
        fontSize: 28,
        fontWeight: "800",
        color: "#1f2937",
        marginBottom: 4,
    },
    statLabel: {
        fontSize: 12,
        fontWeight: "600",
        color: "#6b7280",
        textAlign: "center",
    },
    searchBar: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#fff",
        borderRadius: 12,
        paddingHorizontal: 16,
        paddingVertical: 12,
        gap: 12,
        marginBottom: 12,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
        elevation: 1,
    },
    searchBarDark: {
        backgroundColor: "#1e293b",
    },
    searchInput: {
        flex: 1,
        fontSize: 15,
        color: "#1f2937",
    },
    filterChipsContainer: {
        flexDirection: "row",
        gap: 8,
    },
    filterChip: {
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 12,
        backgroundColor: "transparent",
        borderWidth: 1,
        borderColor: "#e5e7eb",
    },
    filterChipDark: {
        borderColor: "#334155",
    },
    filterChipActive: {
        backgroundColor: "#3b82f6",
        borderColor: "#3b82f6",
    },
    filterChipActiveDark: {
        backgroundColor: "#2563eb",
        borderColor: "#2563eb",
    },
    filterChipText: {
        fontSize: 14,
        fontWeight: "600",
        color: "#6b7280",
    },
    filterChipTextActive: {
        color: "#fff",
    },
    listHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 16,
    },
    patientCount: {
        fontSize: 14,
        color: "#6b7280",
    },
    listContent: {
        paddingBottom: 16,
    },
    patientCard: {
        backgroundColor: "#fff",
        borderRadius: 16,
        padding: 16,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
        elevation: 2,
    },
    patientCardDark: {
        backgroundColor: "#1e293b",
    },
    patientCardHeader: {
        flexDirection: "row",
        marginBottom: 12,
    },
    patientAvatarContainer: {
        marginRight: 12,
    },
    patientAvatar: {
        width: 56,
        height: 56,
        borderRadius: 14,
        justifyContent: "center",
        alignItems: "center",
    },
    patientAvatarText: {
        fontSize: 20,
        fontWeight: "700",
    },
    patientInfo: {
        flex: 1,
        justifyContent: "center",
    },
    patientName: {
        fontSize: 17,
        fontWeight: "700",
        color: "#1f2937",
        marginBottom: 6,
    },
    patientMetaRow: {
        flexDirection: "row",
        gap: 8,
    },
    healthScoreBadge: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 8,
    },
    healthScoreText: {
        fontSize: 12,
        fontWeight: "700",
    },
    riskBadge: {
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 8,
    },
    riskText: {
        fontSize: 11,
        fontWeight: "700",
        textTransform: "uppercase",
        letterSpacing: 0.5,
    },
    patientCardBody: {
        gap: 8,
        marginBottom: 12,
    },
    infoItem: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    infoItemText: {
        fontSize: 14,
        color: "#6b7280",
        flex: 1,
    },
    conditionsContainer: {
        marginBottom: 12,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: "#f3f4f6",
    },
    conditionsHeader: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        marginBottom: 8,
    },
    conditionsLabel: {
        fontSize: 12,
        fontWeight: "600",
        color: "#6b7280",
        textTransform: "uppercase",
        letterSpacing: 0.5,
    },
    conditionsChips: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 6,
    },
    conditionChip: {
        backgroundColor: "#f3f4f6",
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
    },
    conditionChipDark: {
        backgroundColor: "#334155",
    },
    conditionChipText: {
        fontSize: 12,
        color: "#6b7280",
        fontWeight: "500",
    },
    patientCardFooter: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: "#f3f4f6",
    },
    lastVisitContainer: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    lastVisitText: {
        fontSize: 13,
        color: "#6b7280",
    },
    emptyState: {
        backgroundColor: "#fff",
        borderRadius: 16,
        padding: 48,
        alignItems: "center",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
        elevation: 1,
    },
    emptyStateDark: {
        backgroundColor: "#1e293b",
    },
    emptyTitle: {
        fontSize: 18,
        fontWeight: "700",
        color: "#1f2937",
        marginTop: 16,
        marginBottom: 8,
    },
    emptyText: {
        fontSize: 14,
        color: "#6b7280",
        textAlign: "center",
        lineHeight: 20,
    },
    textLight: {
        color: "#fff",
    },
    textMuted: {
        color: "#9ca3af",
    },
});