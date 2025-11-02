// components/PatientModal.tsx - WITH SIGNATURE CAPTURE

import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Animated,
    Dimensions,
    Linking,
    Modal,
    PanResponder,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    useColorScheme,
    View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { supabase } from '../lib/supabase';
import { Appointment, HealthRecord, PatientRecord, Prescription } from '../types/supabase';

const { width } = Dimensions.get('window');

type TabKey = 'summary' | 'appointments' | 'records' | 'prescriptions' | 'actions';

const TABS: Array<{ key: TabKey; label: string; icon: keyof typeof Ionicons.glyphMap }> = [
    { key: 'summary', label: 'Overview', icon: 'pulse-outline' },
    { key: 'appointments', label: 'Visits', icon: 'calendar-outline' },
    { key: 'records', label: 'Records', icon: 'document-text-outline' },
    { key: 'prescriptions', label: 'Rx', icon: 'medical-outline' },
    { key: 'actions', label: 'Actions', icon: 'add-circle-outline' },
];

interface PatientModalProps {
    isVisible: boolean;
    patientId: string;
    onClose: () => void;
}

type Pharmacy = { name: string };
type PrescriptionWithDoctor = Prescription & { doctor_id: string | null };
type PrescriptionWithPharmacy = PrescriptionWithDoctor & { pharmacy: Pharmacy | null };
type PatientRecordFull = Omit<PatientRecord, 'prescriptions'> & {
    prescriptions: PrescriptionWithPharmacy[];
    appointments: Appointment[];
    health_records: HealthRecord[];
};

async function fetchPatientRecord(id: string): Promise<PatientRecordFull | null> {
    const { data, error } = await supabase
        .from('patients')
        .select(`
            id, first_name, last_name, email, readable_id, health_score, gender,
            appointments (id, scheduled_at, type, status, doctor_id, meeting_url),
            health_records (id, record_type, record_date, details),
            prescriptions (id, medication, dosage, status, created_at, doctor_id, pharmacy:pharmacies(name), signature)
        `)
        .eq('id', id)
        .single();

    if (error) {
        console.error('Error fetching patient data:', error.message);
        return null;
    }
    return data as unknown as PatientRecordFull;
}

const getRiskColor = (score: number, isDark: boolean) => {
    if (score <= 30) return isDark ? '#ff6b9d' : '#ef4444';
    if (score <= 70) return isDark ? '#ffb74d' : '#f59e0b';
    return isDark ? '#4ade80' : '#10b981';
};


// SIGNATURE PAD COMPONENT
const SignaturePad = React.forwardRef(({ onSignatureChange, isDark, onDrawingStatusChange }: { onSignatureChange: (svg: string) => void; isDark: boolean; onDrawingStatusChange?: (isDrawing: boolean) => void }, ref) => {
    // 1. State for drawing/rendering paths (triggers re-render)
    const [paths, setPaths] = useState<string[]>([]);
    const [isDrawing, setIsDrawing] = useState(false);

    // 2. Refs for internal, immediate updates that DON'T trigger a re-render
    const pathsRef = useRef<string[]>([]);
    const currentPathRef = useRef<string>('');
    const onSignatureChangeRef = useRef(onSignatureChange);
    const isDarkRef = useRef(isDark);

    // Keep refs updated with latest props/state
    useEffect(() => {
        onSignatureChangeRef.current = onSignatureChange;
    }, [onSignatureChange]);

    useEffect(() => {
        isDarkRef.current = isDark;
    }, [isDark]);

    // Function to generate the final SVG string
    const generateSVG = useCallback((allPaths: string[]) => {
        if (allPaths.length === 0) {
            return '';
        }
        // ✅ FIX: Always store as BLACK for PDF compatibility
        const svgPaths = allPaths.map(p => `<path d="${p}" stroke="#000000" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" />`).join('');
        return `<svg width="100%" height="100%" viewBox="0 0 300 150" xmlns="http://www.w3.org/2000/svg">${svgPaths}</svg>`;
    }, []);

    React.useImperativeHandle(ref, () => ({
    // Expose a function that returns the currently stored SVG
    getCurrentSignature: () => {
        // This ensures we return the SVG based on the committed paths in the ref
        return generateSVG(pathsRef.current);
    },
    // Optionally, expose a programmatic clear function
    clear: clearSignature,
    }));

    const panResponder = useRef(
        PanResponder.create({
            onStartShouldSetPanResponder: () => true,
            onMoveShouldSetPanResponder: () => true,

            onPanResponderGrant: (evt) => {
                const locationX = evt.nativeEvent.locationX;
                const locationY = evt.nativeEvent.locationY;
                const newPath = `M${locationX},${locationY}`;
                
                // Use ref for immediate update
                currentPathRef.current = newPath; 
                setIsDrawing(true);

                // Signal that drawing has started
                onDrawingStatusChange && onDrawingStatusChange(true);
            },

            onPanResponderMove: (evt) => {
                const locationX = evt.nativeEvent.locationX;
                const locationY = evt.nativeEvent.locationY;
                
                // Update the ref directly
                currentPathRef.current += ` L${locationX},${locationY}`; 
                
                // Force a re-render to draw the current path visually
                // A common pattern is to update a dummy state or paths to see the drawing live
                // We'll update paths state with the current drawing line
                setPaths([...pathsRef.current, currentPathRef.current]);
            },

            onPanResponderRelease: () => {
                const path = currentPathRef.current;
                
                if (path && path.length > 2) { // Check if a meaningful path was drawn
                    // 1. Get the current overall paths
                    const newPaths = [...pathsRef.current, path];
                    
                    // 2. Commit the new paths to the ref
                    pathsRef.current = newPaths; 
                    
                    // 3. Update state to re-render all stable paths
                    setPaths(newPaths); 

                    // 4. Clear the current drawing line ref
                    currentPathRef.current = ''; 
                    
                    // 5. Generate and call the prop function with the final SVG
                    const svgString = generateSVG(newPaths);
                    onSignatureChangeRef.current(svgString);
                } else {
                    // If the path was just a tap and not a drawing, remove the current path from the temporary paths state
                    setPaths(pathsRef.current);
                }
                
                setIsDrawing(false);
                // Signal that drawing has ended
                onDrawingStatusChange && onDrawingStatusChange(false);
            },
        })
    ).current;

    const clearSignature = () => {
        setPaths([]);
        pathsRef.current = [];
        currentPathRef.current = '';
        onSignatureChange('');
        onDrawingStatusChange && onDrawingStatusChange(false);
    };

    // Display white in dark mode, but stored SVG always black
    const displayColor = isDark ? '#fff' : '#000';
    const hasSignature = paths.length > 0 || isDrawing;
    
    // The main issue was using `currentPath` (state) inside `onPanResponderRelease` (ref closure).
    // The fix involves using `currentPathRef.current` inside the PanResponder handlers
    // and updating `paths` (state) inside `onPanResponderRelease` to trigger a final re-render.

    return (
        <View>
            <View 
                style={[styles.signaturePadContainer, isDark && styles.signaturePadContainerDark]} 
                {...panResponder.panHandlers}
            >
                <Svg height="150" width="100%" viewBox="0 0 300 150">
                    {paths.map((path, index) => (
                        <Path 
                            key={index} 
                            d={path} 
                            stroke={displayColor} 
                            strokeWidth="2" 
                            fill="none" 
                            strokeLinecap="round" 
                            strokeLinejoin="round"
                        />
                    ))}
                    {/* The temporary path is now included in the `paths` state during `onPanResponderMove` for live drawing */}
                </Svg>
                {!hasSignature && (
                    <View style={styles.signaturePlaceholder}>
                        <Text style={[styles.signaturePlaceholderText, isDark && styles.textMuted]}>
                            Sign here
                        </Text>
                    </View>
                )}
            </View>
            {pathsRef.current.length > 0 && ( // Use ref to decide whether to show the clear button
                <TouchableOpacity style={styles.clearButton} onPress={clearSignature}>
                    <Ionicons name="refresh-outline" size={16} color="#ef4444" />
                    <Text style={styles.clearButtonText}>Clear</Text>
                </TouchableOpacity>
            )}
        </View>
    );
});

// Animated Stat Card Component
const StatCard = ({ icon, label, value, color, delay, isDark }: any) => {
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideAnim = useRef(new Animated.Value(20)).current;

    useEffect(() => {
        Animated.parallel([
            Animated.timing(fadeAnim, {
                toValue: 1,
                duration: 600,
                delay: delay,
                useNativeDriver: true,
            }),
            Animated.timing(slideAnim, {
                toValue: 0,
                duration: 600,
                delay: delay,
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
            <View style={[styles.statIconContainer, { backgroundColor: color + '15' }]}>
                <Ionicons name={icon} size={20} color={color} />
            </View>
            <Text style={[styles.statValue, isDark && styles.textLight]}>{value}</Text>
            <Text style={[styles.statLabel, isDark && styles.textMuted]}>{label}</Text>
        </Animated.View>
    );
};

// Patient Summary Section
const PatientSummarySection = ({ record, isDark }: { record: PatientRecordFull; isDark: boolean }) => {
    const completedVisits = record.appointments.filter((a) => a.status === 'completed').length;
    const upcomingVisits = record.appointments.filter(
        (a) => new Date(a.scheduled_at) > new Date() && a.status === 'scheduled'
    ).length;
    const totalRecords = record.health_records.length;
    const activeRx = record.prescriptions.filter((p) => p.status === 'active').length;

    const healthColor = getRiskColor(record.health_score, isDark);

    return (
        <ScrollView style={styles.sectionContent} showsVerticalScrollIndicator={false}>
            <View style={[styles.healthScoreCard, isDark && styles.healthScoreCardDark]}>
                <View style={styles.healthScoreHeader}>
                    <View>
                        <Text style={[styles.healthScoreLabel, isDark && styles.textMuted]}>
                            Health Score
                        </Text>
                        <Text style={[styles.healthScoreValue, { color: healthColor }]}>
                            {record.health_score}
                            <Text style={styles.healthScoreMax}>/100</Text>
                        </Text>
                    </View>
                    <View style={[styles.healthScoreBadge, { backgroundColor: healthColor + '20' }]}>
                        <Ionicons name="pulse" size={32} color={healthColor} />
                    </View>
                </View>
                <View style={[styles.healthScoreBar, isDark && styles.healthScoreBarDark]}>
                    <View
                        style={[
                            styles.healthScoreProgress,
                            { width: `${record.health_score}%`, backgroundColor: healthColor },
                        ]}
                    />
                </View>
                <Text style={[styles.healthScoreStatus, { color: healthColor }]}>
                    {record.health_score > 70
                        ? 'Excellent Health'
                        : record.health_score > 30
                        ? 'Moderate Risk'
                        : 'Needs Attention'}
                </Text>
            </View>

            <View style={[styles.infoCard, isDark && styles.infoCardDark]}>
                <View style={styles.infoRow}>
                    <Ionicons
                        name="person-outline"
                        size={18}
                        color={isDark ? '#9ca3af' : '#6b7280'}
                    />
                    <Text style={[styles.infoText, isDark && styles.textLight]}>
                        {record.gender || 'Not specified'}
                    </Text>
                </View>
                <View style={styles.infoRow}>
                    <Ionicons
                        name="mail-outline"
                        size={18}
                        color={isDark ? '#9ca3af' : '#6b7280'}
                    />
                    <Text style={[styles.infoText, isDark && styles.textLight]}>{record.email}</Text>
                </View>
                <View style={styles.infoRow}>
                    <Ionicons
                        name="finger-print-outline"
                        size={18}
                        color={isDark ? '#9ca3af' : '#6b7280'}
                    />
                    <Text style={[styles.infoText, isDark && styles.textLight]}>
                        ID: {record.readable_id}
                    </Text>
                </View>
            </View>

            <Text style={[styles.sectionTitle, isDark && styles.textLight]}>Quick Stats</Text>
            <View style={styles.statsGrid}>
                <StatCard
                    icon="checkmark-circle-outline"
                    label="Completed visits"
                    value={completedVisits}
                    color="#10b981"
                    delay={0}
                    isDark={isDark}
                />
                <StatCard
                    icon="time-outline"
                    label="Upcoming visits"
                    value={upcomingVisits}
                    color="#3b82f6"
                    delay={100}
                    isDark={isDark}
                />
                <StatCard
                    icon="document-text-outline"
                    label="Medical records"
                    value={totalRecords}
                    color="#8b5cf6"
                    delay={200}
                    isDark={isDark}
                />
                <StatCard
                    icon="medical-outline"
                    label="Active prescriptions"
                    value={activeRx}
                    color="#f59e0b"
                    delay={300}
                    isDark={isDark}
                />
            </View>
        </ScrollView>
    );
};

// Appointments Section
const AppointmentSection = ({ appointments, isDark }: { appointments: Appointment[]; isDark: boolean }) => (
    <ScrollView style={styles.sectionContent} showsVerticalScrollIndicator={false}>
        {appointments.length === 0 ? (
            <View style={styles.emptyState}>
                <Ionicons name="calendar-outline" size={48} color={isDark ? '#4b5563' : '#d1d5db'} />
                <Text style={[styles.emptyText, isDark && styles.textMuted]}>No appointments found</Text>
            </View>
        ) : (
            appointments
                .sort((a, b) => new Date(b.scheduled_at).getTime() - new Date(a.scheduled_at).getTime())
                .map((appt) => {
                    const isUpcoming = new Date(appt.scheduled_at) > new Date();
                    const statusColor =
                        appt.status === 'completed'
                            ? '#10b981'
                            : isUpcoming
                            ? '#3b82f6'
                            : '#ef4444';

                    return (
                        <View key={appt.id} style={[styles.card, isDark && styles.cardDark]}>
                            <View style={styles.cardHeader}>
                                <View style={styles.cardTitleRow}>
                                    <Ionicons
                                        name={
                                            appt.type.toLowerCase() === 'virtual'
                                                ? 'videocam-outline'
                                                : 'location-outline'
                                        }
                                        size={20}
                                        color={statusColor}
                                    />
                                    <Text style={[styles.cardTitle, isDark && styles.textLight]}>
                                        {appt.type}
                                    </Text>
                                </View>
                                <View
                                    style={[styles.statusBadge, { backgroundColor: statusColor + '20' }]}
                                >
                                    <Text style={[styles.statusText, { color: statusColor }]}>
                                        {appt.status}
                                    </Text>
                                </View>
                            </View>
                            <Text style={[styles.cardDetail, isDark && styles.textMuted]}>
                                {new Date(appt.scheduled_at).toLocaleString('en-US', {
                                    dateStyle: 'medium',
                                    timeStyle: 'short',
                                })}
                            </Text>
                            {appt.meeting_url && (
                                <TouchableOpacity
                                    style={styles.linkButton}
                                    onPress={() => Linking.openURL(appt.meeting_url)}
                                >
                                    <Ionicons name="videocam-outline" size={16} color="#3b82f6" />
                                    <Text style={styles.linkText}>Join Call</Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    );
                })
        )}
    </ScrollView>
);

// Health Records Section
const HealthRecordSection = ({ records, isDark }: { records: HealthRecord[]; isDark: boolean }) => (
    <ScrollView style={styles.sectionContent} showsVerticalScrollIndicator={false}>
        {records.length === 0 ? (
            <View style={styles.emptyState}>
                <Ionicons name="document-text-outline" size={48} color={isDark ? '#4b5563' : '#d1d5db'} />
                <Text style={[styles.emptyText, isDark && styles.textMuted]}>No records found</Text>
            </View>
        ) : (
            records
                .sort((a, b) => new Date(b.record_date).getTime() - new Date(a.record_date).getTime())
                .map((record) => (
                    <View key={record.id} style={[styles.card, isDark && styles.cardDark]}>
                        <View style={styles.cardHeader}>
                            <View style={styles.cardTitleRow}>
                                <Ionicons name="document-outline" size={20} color="#8b5cf6" />
                                <Text style={[styles.cardTitle, isDark && styles.textLight]}>
                                    {record.record_type}
                                </Text>
                            </View>
                        </View>
                        <Text style={[styles.cardDetail, isDark && styles.textMuted]}>
                            {new Date(record.record_date).toLocaleDateString('en-US', {
                                dateStyle: 'medium',
                            })}
                        </Text>
                        <Text
                            style={[styles.cardDescription, isDark && styles.textMuted]}
                            numberOfLines={3}
                        >
                            {record.details}
                        </Text>
                    </View>
                ))
        )}
    </ScrollView>
);

// Prescription Section
const PrescriptionSection = ({
    prescriptions,
    isDark,
    onAction,
}: {
    prescriptions: PrescriptionWithPharmacy[];
    isDark: boolean;
    onAction: (action: 'toggleStatus' | 'delete' | 'edit', prescription: PrescriptionWithPharmacy) => void;
}) => (
    <ScrollView style={styles.sectionContent} showsVerticalScrollIndicator={false}>
        {prescriptions.length === 0 ? (
            <View style={styles.emptyState}>
                <Ionicons name="medical-outline" size={48} color={isDark ? '#4b5563' : '#d1d5db'} />
                <Text style={[styles.emptyText, isDark && styles.textMuted]}>No prescriptions found</Text>
            </View>
        ) : (
            prescriptions
                .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
                .map((rx) => {
                    const statusColor =
                        rx.status === 'active' ? '#10b981' : rx.status === 'completed' ? '#3b82f6' : '#6b7280';

                    return (
                        <View key={rx.id} style={[styles.card, isDark && styles.cardDark]}>
                            <View style={styles.cardHeader}>
                                <View style={styles.cardTitleRow}>
                                    <Ionicons name="medical-outline" size={20} color={statusColor} />
                                    <Text style={[styles.cardTitle, isDark && styles.textLight]}>
                                        {rx.medication}
                                    </Text>
                                </View>
                                <View style={[styles.statusBadge, { backgroundColor: statusColor + '20' }]}>
                                    <Text style={[styles.statusText, { color: statusColor }]}>
                                        {rx.status}
                                    </Text>
                                </View>
                            </View>
                            <Text style={[styles.cardDetail, isDark && styles.textMuted]}>{rx.dosage}</Text>
                            {rx.pharmacy && (
                                <Text style={[styles.cardDescription, isDark && styles.textMuted]}>
                                    Pharmacy: {rx.pharmacy.name}
                                </Text>
                            )}
                            <Text style={[styles.cardDescription, isDark && styles.textMuted]}>
                                Prescribed: {new Date(rx.created_at).toLocaleDateString()}
                            </Text>

                            {rx.status !== 'completed' && (
                                <View style={styles.actionButtons}>
                                    <TouchableOpacity
                                        style={[
                                            styles.actionButton,
                                            { backgroundColor: rx.status === 'active' ? '#f59e0b' : '#10b981' },
                                        ]}
                                        onPress={() => onAction('toggleStatus', rx)}
                                    >
                                        <Text style={styles.actionButtonText}>
                                            {rx.status === 'active' ? 'Deactivate' : 'Activate'}
                                        </Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={[styles.actionButton, styles.actionButtonSecondary]}
                                        onPress={() => onAction('edit', rx)}
                                    >
                                        <Ionicons name="create-outline" size={16} color="#3b82f6" />
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={[styles.actionButton, styles.actionButtonDanger]}
                                        onPress={() => onAction('delete', rx)}
                                    >
                                        <Ionicons name="trash-outline" size={16} color="#ef4444" />
                                    </TouchableOpacity>
                                </View>
                            )}
                        </View>
                    );
                })
        )}
    </ScrollView>
);

// Create Prescription Form WITH SIGNATURE
const CreatePrescriptionForm = ({ patientId, doctorId, isDark, onCancel, onSuccess, onDrawingStatusChange }: any) => {
    const [medication, setMedication] = useState('');
    const [dosage, setDosage] = useState('');
    const [signature, setSignature] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const signaturePadRef = useRef<{ getCurrentSignature: () => string; clear: () => void }>(null);

const handleCreate = async () => {
    // 2. GET THE SIGNATURE VALUE SYNCHRONOUSLY
    const finalSignature = signaturePadRef.current?.getCurrentSignature() || '';
    
    if (!medication || !dosage || !doctorId) {
        Alert.alert('Error', 'All fields are required');
        return;
    }

    if (!finalSignature) { // 3. Use the synchronous value for validation
        Alert.alert('Error', 'Please provide your signature');
        return;
    }

    setIsSubmitting(true);
    const { error } = await supabase.from('prescriptions').insert({
        patient_id: patientId,
        doctor_id: doctorId,
        medication: medication.trim(),
        dosage: dosage.trim(),
        signature: finalSignature, // 4. Use the synchronous value for saving
        status: 'active',
        created_at: new Date().toISOString(),
    });

    setIsSubmitting(false);

    if (error) {
        Alert.alert('Error', error.message);
    } else {
        Alert.alert('Success', 'Prescription created and signed');
        setMedication('');
        setDosage('');
        
        // Use the ref to clear the pad instead of relying on state (best practice)
        signaturePadRef.current?.clear(); 
        
        onSuccess();
    }
};

    return (
        <View style={[styles.formContainer, isDark && styles.formContainerDark]}>
            <Text style={[styles.formTitle, isDark && styles.textLight]}>New Prescription</Text>
            <TextInput
                style={[styles.input, isDark && styles.inputDark]}
                placeholder="Medication name"
                placeholderTextColor={isDark ? '#6b7280' : '#9ca3af'}
                value={medication}
                onChangeText={setMedication}
            />
            <TextInput
                style={[styles.input, styles.inputMultiline, isDark && styles.inputDark]}
                placeholder="Dosage and instructions"
                placeholderTextColor={isDark ? '#6b7280' : '#9ca3af'}
                value={dosage}
                onChangeText={setDosage}
                multiline
                numberOfLines={3}
            />
            
            <Text style={[styles.signatureLabel, isDark && styles.textLight]}>
                Doctor's Signature *
            </Text>
            {/* NEW: Pass the handler down to SignaturePad */}
            <SignaturePad 
                ref={signaturePadRef} // <-- Pass the ref here
                onSignatureChange={() => {}} // We can now make this an empty function 
                isDark={isDark} 
                onDrawingStatusChange={onDrawingStatusChange} 
            />
            
            <View style={styles.formButtons}>
                <TouchableOpacity
                    style={[styles.formButton, styles.formButtonCancel]}
                    onPress={onCancel}
                    disabled={isSubmitting}
                >
                    <Text style={styles.formButtonCancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.formButton, styles.formButtonSubmit]}
                    onPress={handleCreate}
                    disabled={isSubmitting}
                >
                    {isSubmitting ? (
                        <ActivityIndicator color="#fff" size="small" />
                    ) : (
                        <Text style={styles.formButtonText}>Create & Sign</Text>
                    )}
                </TouchableOpacity>
            </View>
        </View>
    );
};

const CreateHealthRecordForm = ({ patientId, isDark, onCancel, onSuccess }: any) => {
    const [recordType, setRecordType] = useState('');
    const [details, setDetails] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleCreate = async () => {
        if (!recordType || !details) {
            Alert.alert('Error', 'All fields are required');
            return;
        }

        setIsSubmitting(true);
        const { error } = await supabase.from('health_records').insert({
            patient_id: patientId,
            record_type: recordType.trim(),
            details: details.trim(),
            record_date: new Date().toISOString(),
        });

        setIsSubmitting(false);

        if (error) {
            Alert.alert('Error', error.message);
        } else {
            Alert.alert('Success', 'Health record added');
            setRecordType('');
            setDetails('');
            onSuccess();
        }
    };

    return (
        <View style={[styles.formContainer, isDark && styles.formContainerDark]}>
            <Text style={[styles.formTitle, isDark && styles.textLight]}>New Health Record</Text>
            <TextInput
                style={[styles.input, isDark && styles.inputDark]}
                placeholder="Record type (e.g., Lab Result, Clinical Note)"
                placeholderTextColor={isDark ? '#6b7280' : '#9ca3af'}
                value={recordType}
                onChangeText={setRecordType}
            />
            <TextInput
                style={[styles.input, styles.inputMultiline, isDark && styles.inputDark]}
                placeholder="Details and observations"
                placeholderTextColor={isDark ? '#6b7280' : '#9ca3af'}
                value={details}
                onChangeText={setDetails}
                multiline
                numberOfLines={4}
            />
            <View style={styles.formButtons}>
                <TouchableOpacity
                    style={[styles.formButton, styles.formButtonCancel]}
                    onPress={onCancel}
                    disabled={isSubmitting}
                >
                    <Text style={styles.formButtonCancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.formButton, styles.formButtonSubmit]}
                    onPress={handleCreate}
                    disabled={isSubmitting}
                >
                    {isSubmitting ? (
                        <ActivityIndicator color="#fff" size="small" />
                    ) : (
                        <Text style={styles.formButtonText}>Save</Text>
                    )}
                </TouchableOpacity>
            </View>
        </View>
    );
};

// Actions Section
const ActionsSection = ({
    isDark,
    onNewPrescription,
    onNewHealthRecord,
    isPrescriptionFormVisible,
    isHealthRecordFormVisible,
    patientId,
    doctorId,
    onPrescriptionFormCancel,
    onPrescriptionFormSuccess,
    onHealthRecordFormCancel,
    onHealthRecordFormSuccess,
}: any) => {
    // NEW: State to track if the user is currently drawing the signature
    const [isDrawing, setIsDrawing] = useState(false);

    if (isPrescriptionFormVisible) {
        return (
            // FIX: Disable ScrollView when drawing the signature
            <ScrollView 
                style={styles.sectionContent} 
                showsVerticalScrollIndicator={false}
                scrollEnabled={!isDrawing} // THIS IS THE KEY FIX
            >
                <CreatePrescriptionForm
                    patientId={patientId}
                    doctorId={doctorId}
                    isDark={isDark}
                    onCancel={onPrescriptionFormCancel}
                    onSuccess={onPrescriptionFormSuccess}
                    // NEW: Pass the state setter to the form
                    onDrawingStatusChange={setIsDrawing} 
                />
            </ScrollView>
        );
    }

    if (isHealthRecordFormVisible) {
        return (
            <ScrollView style={styles.sectionContent} showsVerticalScrollIndicator={false}>
                <CreateHealthRecordForm
                    patientId={patientId}
                    isDark={isDark}
                    onCancel={onHealthRecordFormCancel}
                    onSuccess={onHealthRecordFormSuccess}
                />
            </ScrollView>
        );
    }

    return (
        <ScrollView style={styles.sectionContent} showsVerticalScrollIndicator={false}>
            <View style={styles.actionsGrid}>
                <TouchableOpacity
                    style={[styles.actionCard, isDark && styles.actionCardDark]}
                    onPress={onNewPrescription}
                >
                    <View style={[styles.actionIconContainer, { backgroundColor: '#10b98115' }]}>
                        <Ionicons name="medical-outline" size={28} color="#10b981" />
                    </View>
                    <Text style={[styles.actionCardTitle, isDark && styles.textLight]}>
                        New Prescription
                    </Text>
                    <Text style={[styles.actionCardDescription, isDark && styles.textMuted]}>
                        Create and issue a new prescription
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={[styles.actionCard, isDark && styles.actionCardDark]}
                    onPress={onNewHealthRecord}
                >
                    <View style={[styles.actionIconContainer, { backgroundColor: '#8b5cf615' }]}>
                        <Ionicons name="document-text-outline" size={28} color="#8b5cf6" />
                    </View>
                    <Text style={[styles.actionCardTitle, isDark && styles.textLight]}>
                        Add Health Record
                    </Text>
                    <Text style={[styles.actionCardDescription, isDark && styles.textMuted]}>
                        Document patient observations
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={[styles.actionCard, isDark && styles.actionCardDark]}
                    onPress={() => Alert.alert('Coming Soon', 'Start consultation feature')}
                >
                    <View style={[styles.actionIconContainer, { backgroundColor: '#3b82f615' }]}>
                        <Ionicons name="chatbubble-outline" size={28} color="#3b82f6" />
                    </View>
                    <Text style={[styles.actionCardTitle, isDark && styles.textLight]}>
                        Start Consultation
                    </Text>
                    <Text style={[styles.actionCardDescription, isDark && styles.textMuted]}>
                        Begin a virtual consultation
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={[styles.actionCard, isDark && styles.actionCardDark]}
                    onPress={() => Alert.alert('Coming Soon', 'Schedule follow-up feature')}
                >
                    <View style={[styles.actionIconContainer, { backgroundColor: '#f59e0b15' }]}>
                        <Ionicons name="calendar-outline" size={28} color="#f59e0b" />
                    </View>
                    <Text style={[styles.actionCardTitle, isDark && styles.textLight]}>
                        Schedule Follow-up
                    </Text>
                    <Text style={[styles.actionCardDescription, isDark && styles.textMuted]}>
                        Book next appointment
                    </Text>
                </TouchableOpacity>
            </View>
        </ScrollView>
    );
};

// Main Component
export default function PatientModal({ isVisible, patientId, onClose }: PatientModalProps) {
    const scheme = useColorScheme();
    const isDark = scheme === 'dark';

    const [record, setRecord] = useState<PatientRecordFull | null>(null);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<TabKey>('summary');
    const [isPrescriptionFormVisible, setIsPrescriptionFormVisible] = useState(false);
    const [isHealthRecordFormVisible, setIsHealthRecordFormVisible] = useState(false);
    const [doctorId, setDoctorId] = useState<string | null>(null);

    const slideAnim = useRef(new Animated.Value(0)).current;

    const loadRecord = useCallback(async () => {
        if (!patientId) return;
        setLoading(true);
        const result = await fetchPatientRecord(patientId);
        setRecord(result);
        setLoading(false);
    }, [patientId]);

    useEffect(() => {
        if (!isVisible || !patientId) {
            setRecord(null);
            setActiveTab('summary');
            setIsPrescriptionFormVisible(false);
            setIsHealthRecordFormVisible(false);
            return;
        }

        async function getDoctorId() {
            const {
                data: { user },
            } = await supabase.auth.getUser();
            if (user) {
                const { data } = await supabase
                    .from('doctors')
                    .select('auth_id')
                    .eq('auth_id', user.id)
                    .single();
                setDoctorId(data?.auth_id || null);
            }
        }

        loadRecord();
        getDoctorId();

        Animated.spring(slideAnim, {
            toValue: 1,
            useNativeDriver: true,
            tension: 50,
            friction: 7,
        }).start();
    }, [isVisible, patientId, loadRecord]);

    const handlePrescriptionAction = useCallback(
        async (action: string, prescription: PrescriptionWithPharmacy) => {
            if (!doctorId) {
                Alert.alert('Error', 'Doctor ID not found');
                return;
            }

            if (action === 'delete') {
                Alert.alert('Confirm Delete', 'Delete this prescription?', [
                    { text: 'Cancel', style: 'cancel' },
                    {
                        text: 'Delete',
                        style: 'destructive',
                        onPress: async () => {
                            const { error } = await supabase
                                .from('prescriptions')
                                .delete()
                                .eq('id', prescription.id);
                            if (error) {
                                Alert.alert('Error', error.message);
                            } else {
                                loadRecord();
                            }
                        },
                    },
                ]);
            } else if (action === 'toggleStatus') {
                if (prescription.status === 'completed') {
                    Alert.alert('Error', 'Cannot modify completed prescription');
                    return;
                }
                const newStatus = prescription.status === 'active' ? 'inactive' : 'active';
                const { error } = await supabase
                    .from('prescriptions')
                    .update({ status: newStatus })
                    .eq('id', prescription.id);
                if (error) {
                    Alert.alert('Error', error.message);
                } else {
                    loadRecord();
                }
            } else if (action === 'edit') {
                if (prescription.status === 'completed') {
                    Alert.alert('Error', 'Cannot edit completed prescription');
                    return;
                }
                Alert.prompt(
                    'Edit Dosage',
                    'Enter new dosage and instructions:',
                    async (newDosage) => {
                        if (!newDosage) return;
                        const { error } = await supabase
                            .from('prescriptions')
                            .update({ dosage: newDosage })
                            .eq('id', prescription.id);
                        if (error) {
                            Alert.alert('Error', error.message);
                        } else {
                            loadRecord();
                        }
                    },
                    'plain-text',
                    prescription.dosage
                );
            }
        },
        [doctorId, loadRecord]
    );

    const renderTabContent = () => {
        if (!record) return null;

        switch (activeTab) {
            case 'summary':
                return <PatientSummarySection record={record} isDark={isDark} />;
            case 'appointments':
                return <AppointmentSection appointments={record.appointments} isDark={isDark} />;
            case 'records':
                return <HealthRecordSection records={record.health_records} isDark={isDark} />;
            case 'prescriptions':
                return (
                    <PrescriptionSection
                        prescriptions={record.prescriptions}
                        isDark={isDark}
                        onAction={handlePrescriptionAction}
                    />
                );
            case 'actions':
                return (
                    <ActionsSection
                        isDark={isDark}
                        onNewPrescription={() => {
                            setIsHealthRecordFormVisible(false);
                            setIsPrescriptionFormVisible(true);
                        }}
                        onNewHealthRecord={() => {
                            setIsPrescriptionFormVisible(false);
                            setIsHealthRecordFormVisible(true);
                        }}
                        isPrescriptionFormVisible={isPrescriptionFormVisible}
                        isHealthRecordFormVisible={isHealthRecordFormVisible}
                        patientId={patientId}
                        doctorId={doctorId}
                        onPrescriptionFormCancel={() => setIsPrescriptionFormVisible(false)}
                        onPrescriptionFormSuccess={() => {
                            setIsPrescriptionFormVisible(false);
                            setActiveTab('prescriptions');
                            loadRecord();
                        }}
                        onHealthRecordFormCancel={() => setIsHealthRecordFormVisible(false)}
                        onHealthRecordFormSuccess={() => {
                            setIsHealthRecordFormVisible(false);
                            setActiveTab('records');
                            loadRecord();
                        }}
                    />
                );
            default:
                return null;
        }
    };

    return (
        <Modal animationType="slide" transparent={false} visible={isVisible} onRequestClose={onClose}>
            <SafeAreaView style={[styles.container, isDark && styles.containerDark]}>
                {/* Header */}
                <View style={[styles.header, isDark && styles.headerDark]}>
                    <View style={styles.headerLeft}>
                        <TouchableOpacity onPress={onClose} style={styles.backButton}>
                            <Ionicons
                                name="chevron-back"
                                size={28}
                                color={isDark ? '#fff' : '#1f2937'}
                            />
                        </TouchableOpacity>
                        <View>
                            <Text style={[styles.headerTitle, isDark && styles.textLight]}>
                                {record ? `${record.first_name} ${record.last_name}` : 'Patient'}
                            </Text>
                            {record && (
                                <Text style={[styles.headerSubtitle, isDark && styles.textMuted]}>
                                    Patient Record
                                </Text>
                            )}
                        </View>
                    </View>
                </View>

                {loading ? (
                    <View style={styles.loadingContainer}>
                        <ActivityIndicator size="large" color="#3b82f6" />
                        <Text style={[styles.loadingText, isDark && styles.textMuted]}>
                            Loading patient data...
                        </Text>
                    </View>
                ) : !record ? (
                    <View style={styles.loadingContainer}>
                        <Ionicons name="alert-circle-outline" size={64} color="#ef4444" />
                        <Text style={[styles.errorText, isDark && styles.textLight]}>
                            Patient not found
                        </Text>
                    </View>
                ) : (
                    <>
                        {/* Tab Bar */}
                        <View style={[styles.tabBar, isDark && styles.tabBarDark]}>
                            <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                contentContainerStyle={styles.tabBarContent}
                            >
                                {TABS.map((tab) => (
                                    <TouchableOpacity
                                        key={tab.key}
                                        style={[
                                            styles.tab,
                                            activeTab === tab.key && styles.tabActive,
                                            isDark && styles.tabDark,
                                            activeTab === tab.key && isDark && styles.tabActiveDark,
                                        ]}
                                        onPress={() => setActiveTab(tab.key)}
                                        disabled={isPrescriptionFormVisible || isHealthRecordFormVisible}
                                    >
                                        <Ionicons
                                            name={tab.icon}
                                            size={20}
                                            color={
                                                activeTab === tab.key
                                                    ? '#3b82f6'
                                                    : isDark
                                                    ? '#9ca3af'
                                                    : '#6b7280'
                                            }
                                        />
                                        <Text
                                            style={[
                                                styles.tabLabel,
                                                activeTab === tab.key && styles.tabLabelActive,
                                                isDark && styles.textMuted,
                                                activeTab === tab.key && isDark && styles.tabLabelActiveDark,
                                            ]}
                                        >
                                            {tab.label}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </ScrollView>
                        </View>

                        {/* Content */}
                        <View style={styles.content}>{renderTabContent()}</View>
                    </>
                )}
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
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        gap: 16,
    },
    loadingText: {
        fontSize: 15,
        color: '#6b7280',
    },
    errorText: {
        fontSize: 18,
        fontWeight: '600',
        color: '#1f2937',
        marginTop: 16,
    },
    tabBar: {
        backgroundColor: '#fff',
        borderBottomWidth: 1,
        borderBottomColor: '#e5e7eb',
    },
    tabBarDark: {
        backgroundColor: '#1e293b',
        borderBottomColor: '#334155',
    },
    tabBarContent: {
        paddingHorizontal: 16,
        paddingVertical: 12,
        gap: 8,
    },
    tab: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 12,
        backgroundColor: 'transparent',
    },
    tabDark: {
        backgroundColor: 'transparent',
    },
    tabActive: {
        backgroundColor: '#eff6ff',
    },
    tabActiveDark: {
        backgroundColor: '#1e3a8a20',
    },
    tabLabel: {
        fontSize: 14,
        fontWeight: '600',
        color: '#6b7280',
    },
    tabLabelActive: {
        color: '#3b82f6',
    },
    tabLabelActiveDark: {
        color: '#60a5fa',
    },
    content: {
        flex: 1,
    },
    sectionContent: {
        flex: 1,
        paddingHorizontal: 16,
        paddingTop: 16,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: '700',
        color: '#1f2937',
        marginBottom: 12,
        marginTop: 8,
    },
    healthScoreCard: {
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: 20,
        marginBottom: 16,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
        elevation: 2,
    },
    healthScoreCardDark: {
        backgroundColor: '#1e293b',
    },
    healthScoreHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 16,
    },
    healthScoreLabel: {
        fontSize: 13,
        fontWeight: '600',
        color: '#6b7280',
        marginBottom: 4,
    },
    healthScoreValue: {
        fontSize: 48,
        fontWeight: '800',
        letterSpacing: -2,
    },
    healthScoreMax: {
        fontSize: 24,
        fontWeight: '600',
        opacity: 0.5,
    },
    healthScoreBadge: {
        width: 64,
        height: 64,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
    },
    healthScoreBar: {
        height: 8,
        backgroundColor: '#f3f4f6',
        borderRadius: 4,
        overflow: 'hidden',
        marginBottom: 12,
    },
    healthScoreBarDark: {
        backgroundColor: '#334155',
    },
    healthScoreProgress: {
        height: '100%',
        borderRadius: 4,
    },
    healthScoreStatus: {
        fontSize: 14,
        fontWeight: '700',
        textAlign: 'center',
    },
    infoCard: {
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: 16,
        marginBottom: 16,
        gap: 12,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
        elevation: 1,
    },
    infoCardDark: {
        backgroundColor: '#1e293b',
    },
    infoRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    infoText: {
        fontSize: 15,
        color: '#374151',
        flex: 1,
    },
    statsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 12,
        marginBottom: 16,
    },
    statCard: {
        flex: 1,
        minWidth: (width - 44) / 2,
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: 16,
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
        elevation: 1,
    },
    statCardDark: {
        backgroundColor: '#1e293b',
    },
    statIconContainer: {
        width: 48,
        height: 48,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 12,
    },
    statValue: {
        fontSize: 28,
        fontWeight: '800',
        color: '#1f2937',
        marginBottom: 4,
    },
    statLabel: {
        fontSize: 12,
        fontWeight: '600',
        color: '#6b7280',
        textAlign: 'center',
    },
    emptyState: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingVertical: 64,
        gap: 16,
    },
    emptyText: {
        fontSize: 15,
        color: '#9ca3af',
        fontWeight: '500',
    },
    card: {
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: 16,
        marginBottom: 12,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
        elevation: 1,
    },
    cardDark: {
        backgroundColor: '#1e293b',
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 8,
    },
    cardTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        flex: 1,
    },
    cardTitle: {
        fontSize: 16,
        fontWeight: '700',
        color: '#1f2937',
        flex: 1,
    },
    statusBadge: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
    },
    statusText: {
        fontSize: 11,
        fontWeight: '700',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    cardDetail: {
        fontSize: 14,
        color: '#6b7280',
        marginBottom: 4,
    },
    cardDescription: {
        fontSize: 14,
        color: '#9ca3af',
        lineHeight: 20,
    },
    linkButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginTop: 12,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: '#f3f4f6',
    },
    linkText: {
        fontSize: 14,
        color: '#3b82f6',
        fontWeight: '600',
    },
    actionButtons: {
        flexDirection: 'row',
        gap: 8,
        marginTop: 12,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: '#f3f4f6',
    },
    actionButton: {
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 8,
        justifyContent: 'center',
        alignItems: 'center',
    },
    actionButtonSecondary: {
        backgroundColor: '#eff6ff',
        paddingHorizontal: 12,
    },
    actionButtonDanger: {
        backgroundColor: '#fef2f2',
        paddingHorizontal: 12,
    },
    actionButtonText: {
        fontSize: 13,
        fontWeight: '700',
        color: '#fff',
    },
    actionsGrid: {
        gap: 12,
    },
    actionCard: {
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: 20,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
        elevation: 2,
    },
    actionCardDark: {
        backgroundColor: '#1e293b',
    },
    actionIconContainer: {
        width: 56,
        height: 56,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 16,
    },
    actionCardTitle: {
        fontSize: 17,
        fontWeight: '700',
        color: '#1f2937',
        marginBottom: 6,
    },
    actionCardDescription: {
        fontSize: 14,
        color: '#6b7280',
        lineHeight: 20,
    },
    formContainer: {
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: 20,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
        elevation: 2,
    },
    formContainerDark: {
        backgroundColor: '#1e293b',
    },
    formTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: '#1f2937',
        marginBottom: 20,
    },
    input: {
        backgroundColor: '#f9fafb',
        borderWidth: 1,
        borderColor: '#e5e7eb',
        borderRadius: 12,
        padding: 14,
        fontSize: 15,
        color: '#1f2937',
        marginBottom: 12,
    },
    inputDark: {
        backgroundColor: '#0f172a',
        borderColor: '#334155',
        color: '#fff',
    },
    inputMultiline: {
        height: 100,
        textAlignVertical: 'top',
    },
    formButtons: {
        flexDirection: 'row',
        gap: 12,
        marginTop: 8,
    },
    formButton: {
        flex: 1,
        paddingVertical: 14,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
    },
    formButtonCancel: {
        backgroundColor: '#f3f4f6',
    },
    formButtonSubmit: {
        backgroundColor: '#3b82f6',
    },
    formButtonText: {
        fontSize: 15,
        fontWeight: '700',
        color: '#fff',
    },
    formButtonCancelText: {
        fontSize: 15,
        fontWeight: '700',
        color: '#6b7280',
    },
    textLight: {
        color: '#fff',
    },
    textMuted: {
        color: '#9ca3af',
    },
});