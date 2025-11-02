// components/MedicalHistoryModal.tsx

import { Ionicons } from '@expo/vector-icons';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Animated,
    Dimensions,
    Modal,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    useColorScheme,
    View
} from 'react-native';
import { supabase } from '../lib/supabase';

// 🛠️ CORRECTED FIX: Use standard web APIs (btoa/encodeURIComponent) for Base64 encoding.
const base64Encode = (data: string): string => {
    // 1. encodeURIComponent: Prepares the string for correct encoding of multi-byte characters.
    // 2. unescape: Decodes the string back into a format btoa can handle (required by some environments).
    // 3. btoa: Performs the Base64 conversion.
    return btoa(unescape(encodeURIComponent(data)));
};

const { width } = Dimensions.get('window');

type TabKey = 'overview' | 'records' | 'prescriptions';

const TABS: Array<{ key: TabKey; label: string; icon: keyof typeof Ionicons.glyphMap }> = [
    { key: 'overview', label: 'Overview', icon: 'pulse-outline' },
    { key: 'records', label: 'Health Records', icon: 'document-text-outline' },
    { key: 'prescriptions', label: 'Prescriptions', icon: 'medical-outline' },
];

interface HealthRecord {
    id: string;
    record_type: string;
    record_date: string;
    details: string;
}

interface Doctor {
    first_name: string;
    last_name: string;
}

interface Prescription {
    id: string;
    medication: string;
    dosage: string;
    status: string;
    created_at: string;
    signature: string; 
    doctors?: Doctor; 
}

interface PatientData {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
    readable_id: string;
    health_score: number;
    gender: string;
    health_records: HealthRecord[];
    prescriptions: Prescription[];
}

interface Props {
    visible: boolean;
    onClose: () => void;
    patientId: string;
}

// Animated stat card (omitted for brevity, assume correct)
const StatCard = ({ icon, label, value, color, delay, isDark }: any) => {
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
            <View style={[styles.statIconContainer, { backgroundColor: color + '15' }]}>
                <Ionicons name={icon} size={20} color={color} />
            </View>
            <Text style={[styles.statValue, isDark && styles.textLight]}>{value}</Text>
            <Text style={[styles.statLabel, isDark && styles.textMuted]}>{label}</Text>
        </Animated.View>
    );
};

// Generate HTML for Health Record PDF (omitted for brevity, assume correct)
const generateRecordHTML = (record: HealthRecord, patientData: PatientData) => {
    return `
        <!DOCTYPE html>
        <html>
        <head>
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <style>
                * { margin: 0; padding: 0; box-sizing: border-box; }
                body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; padding: 40px; background: #fff; color: #1f2937; }
                .header { border-bottom: 3px solid #4f1fc0; padding-bottom: 20px; margin-bottom: 30px; }
                .header h1 { color: #4f1fc0; font-size: 28px; margin-bottom: 10px; }
                .patient-info { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 30px; background: #f9fafb; padding: 20px; border-radius: 8px; }
                .info-item { margin-bottom: 8px; }
                .info-label { font-weight: 600; color: #6b7280; font-size: 12px; text-transform: uppercase; }
                .info-value { color: #1f2937; font-size: 15px; margin-top: 4px; }
                .record-section { margin-top: 30px; }
                .record-title { font-size: 20px; font-weight: 700; color: #1f2937; margin-bottom: 15px; padding-bottom: 10px; border-bottom: 2px solid #e5e7eb; }
                .record-meta { display: flex; gap: 20px; margin-bottom: 20px; }
                .record-meta-item { display: flex; align-items: center; gap: 8px; }
                .record-content { background: #f9fafb; padding: 20px; border-radius: 8px; line-height: 1.6; }
                .footer { margin-top: 50px; padding-top: 20px; border-top: 1px solid #e5e7eb; text-align: center; color: #6b7280; font-size: 12px; }
            </style>
        </head>
        <body>
            <div class="header">
                <h1>MedEuphoria Health Record</h1>
                <p style="color: #6b7280; font-size: 14px;">Generated on ${new Date().toLocaleDateString()}</p>
            </div>
            
            <div class="patient-info">
                <div class="info-item">
                    <div class="info-label">Patient Name</div>
                    <div class="info-value">${patientData.first_name} ${patientData.last_name}</div>
                </div>
                <div class="info-item">
                    <div class="info-label">Patient ID</div>
                    <div class="info-value">${patientData.readable_id}</div>
                </div>
                <div class="info-item">
                    <div class="info-label">Email</div>
                    <div class="info-value">${patientData.email}</div>
                </div>
                <div class="info-item">
                    <div class="info-label">Gender</div>
                    <div class="info-value">${patientData.gender || 'Not specified'}</div>
                </div>
            </div>

            <div class="record-section">
                <div class="record-title">${record.record_type}</div>
                <div class="record-meta">
                    <div class="record-meta-item">
                        <span style="color: #6b7280;">📅 Date:</span>
                        <span>${new Date(record.record_date).toLocaleDateString('en-US', { dateStyle: 'long' })}</span>
                    </div>
                </div>
                <div class="record-content">${record.details}</div>
            </div>

            <div class="footer">
                <p>This is an official medical record from MedEuphoria</p>
                <p>Confidential - For medical use only</p>
            </div>
        </body>
        </html>
    `;
};

// Generate prescription HTML with the Base64 fix and color override
const generatePrescriptionHTML = (prescription: Prescription, patientData: PatientData) => {
    
    let signatureSource = null;

if (prescription.signature) {
    try {
        // Simple cleanup - signature is already black from storage
        let cleanSignature = prescription.signature
            .replace(/<\?xml[^>]*\?>/g, '')
            .replace(/<!DOCTYPE[^>]*>/g, '')
            .trim();
        
        // Encode to Base64
        const signatureBase64 = base64Encode(cleanSignature);
        signatureSource = `data:image/svg+xml;base64,${signatureBase64}`;

            // If the original SVG structure is simple (just a <path> inside <svg>),
            // the simpler replacement below might be more reliable:
            cleanSignature = cleanSignature.replace(/stroke="[^"]*"/g, 'stroke="#000000"');
            cleanSignature = cleanSignature.replace(/fill="[^"]*"/g, 'fill="none"');
            if (!cleanSignature.includes('stroke')) {
                // If stroke still isn't present (e.g., if it only contained path data without color)
                // This is a complex heuristic, but essential if the source SVG is inconsistent.
                // A final catch-all: replace the opening SVG tag to inject defaults
                cleanSignature = cleanSignature.replace(
                    /<svg\s/i, 
                    '<svg fill="none" stroke="#000000" stroke-width="2" '
                );
            }


            // 4. Create the Data URI
            signatureSource = `data:image/svg+xml;base64,${signatureBase64}`;

        } catch (e) {
            console.error('Base64 encoding failed for SVG signature:', e);
            signatureSource = null; 
        }
    }

    const doctorName = prescription.doctors 
        ? `Dr. ${prescription.doctors.first_name} ${prescription.doctors.last_name}`
        : 'A Doctor';

    return `
        <!DOCTYPE html>
        <html>
        <head>
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <style>
                * { margin: 0; padding: 0; box-sizing: border-box; }
                body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; padding: 40px; background: #fff; color: #1f2937; }
                .header { border-bottom: 3px solid #10b981; padding-bottom: 20px; margin-bottom: 30px; }
                .header h1 { color: #10b981; font-size: 28px; margin-bottom: 10px; }
                .rx-symbol { font-size: 48px; color: #10b981; margin-bottom: 10px; }
                .patient-info { background: #f0fdf4; padding: 20px; border-radius: 8px; margin-bottom: 30px; border-left: 4px solid #10b981; }
                .info-row { display: flex; justify-content: space-between; margin-bottom: 10px; }
                .info-label { font-weight: 600; color: #065f46; }
                .prescription-box { background: #fff; border: 2px solid #10b981; border-radius: 12px; padding: 30px; margin: 30px 0; }
                .medication-name { font-size: 24px; font-weight: 700; color: #1f2937; margin-bottom: 20px; }
                .dosage { font-size: 16px; background: #f0fdf4; padding: 15px; border-radius: 8px; line-height: 1.6; }
                .status-badge { display: inline-block; padding: 8px 16px; border-radius: 20px; font-weight: 600; text-transform: uppercase; font-size: 12px; }
                .status-active { background: #d1fae5; color: #065f46; }
                .status-inactive { background: #fee2e2; color: #991b1b; }
                
                /* Styles for signature - ESSENTIAL */
                .doctor-info { 
                    margin-top: 30px; 
                    padding: 20px; 
                    background: #f9fafb; 
                    border-radius: 8px; 
                }
                .signature-area {
                    margin-top: 40px;
                    padding-top: 20px;
                    border-top: 1px solid #e5e7eb;
                }
                /* Use CSS to set the size of the SVG image */
                .signature-img {
                    width: 200px; /* Set a specific width for better rendering consistency */
                    height: 100px; /* Set a specific height */
                    object-fit: contain;
                    display: block;
                    padding-bottom: 5px;
                    margin-bottom: 5px;
                }
                .signature-line {
                    height: 1px;
                    width: 200px;
                    background-color: #1f2937;
                    margin-bottom: 5px;
                }
            </style>
        </head>
        <body>
            <div class="header">
                <div class="rx-symbol">℞</div>
                <h1>Prescription</h1>
                <p style="color: #6b7280;">MedEuphoria Healthcare</p>
            </div>
            
            <div class="patient-info">
                <div class="info-row">
                    <span class="info-label">Patient:</span>
                    <span>${patientData.first_name} ${patientData.last_name}</span>
                </div>
                <div class="info-row">
                    <span class="info-label">Patient ID:</span>
                    <span>${patientData.readable_id}</span>
                </div>
                <div class="info-row">
                    <span class="info-label">Date Prescribed:</span>
                    <span>${new Date(prescription.created_at).toLocaleDateString('en-US', { dateStyle: 'long' })}</span>
                </div>
                <div class="info-row">
                    <span class="info-label">Status:</span>
                    <span class="status-badge status-${prescription.status}">${prescription.status}</span>
                </div>
            </div>

            <div class="prescription-box">
                <div class="medication-name">💊 ${prescription.medication}</div>
                <div class="dosage">${prescription.dosage}</div>
            </div>

            <div class="doctor-info">
                <div class="info-label" style="margin-bottom: 10px;">Prescribed By:</div>
                <div style="font-size: 16px; margin-bottom: 10px;">${doctorName}</div>
                
                <div class="signature-area">
                    ${signatureSource ? `
                        <img src="${signatureSource}" class="signature-img" alt="Doctor Signature" />
                        <div class="signature-line"></div>
                        <div style="font-size: 12px; color: #6b7280; margin-top: 5px;">Doctor's Signature (Digitally Signed)</div>
                    ` : `
                        <div style="font-size: 12px; color: #ef4444;">(Signature Missing or Invalid)</div>
                        <div class="signature-line" style="background-color: #ef4444;"></div>
                    `}
                </div>
            </div>

            <div class="footer">
                <p>This is an official prescription from MedEuphoria</p>
                <p>Confidential - For medical and pharmacy use only</p>
                <p style="margin-top: 10px; font-size: 10px;">⚠️ Do not share this prescription without authorization</p>
            </div>
        </body>
        </html>
    `;
};

export default function MedicalHistoryModal({ visible, onClose, patientId }: Props) {
    const scheme = useColorScheme();
    const isDark = scheme === 'dark';

    const [patientData, setPatientData] = useState<PatientData | null>(null);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<TabKey>('overview');
    const [downloadingId, setDownloadingId] = useState<string | null>(null);

    const slideAnim = useRef(new Animated.Value(0)).current;

    const loadData = useCallback(async () => {
        if (!patientId) return;
        setLoading(true);

        try {
            const { data, error } = await supabase
                .from('patients')
                .select(`
                    id, first_name, last_name, email, readable_id, health_score, gender,
                    health_records (id, record_type, record_date, details),
                    prescriptions (
                        id, medication, dosage, status, created_at, signature, 
                        doctors:doctors(first_name, last_name)
                    )
                `)
                .eq('id', patientId)
                .single();

            if (error) throw error;
            setPatientData(data as any);
        } catch (error: any) {
            Alert.alert('Error', 'Could not load medical history');
            console.error(error);
        } finally {
            setLoading(false);
        }
    }, [patientId]);

    useEffect(() => {
        if (visible && patientId) {
            loadData();
            Animated.spring(slideAnim, {
                toValue: 1,
                useNativeDriver: true,
                tension: 50,
                friction: 7,
            }).start();
        } else {
            setActiveTab('overview');
        }
    }, [visible, patientId, loadData]);

    // **UPDATED FUNCTION TO GENERATE AND SHARE PDF**
    const downloadDocument = async (type: 'record' | 'prescription', item: any) => {
        if (!patientData) return;

        setDownloadingId(item.id);

        try {
            // Use the updated HTML generator which now uses Base64 for the signature
            const html = type === 'record'
                ? generateRecordHTML(item as HealthRecord, patientData)
                : generatePrescriptionHTML(item as Prescription, patientData); 

            // Generate PDF from the HTML content
            const { uri } = await Print.printToFileAsync({ html });

            // Create a custom filename for the shared PDF file
            const date = new Date().toISOString().split('T')[0];
            const newFileName = type === 'record'
                ? `Health_Record_${patientData.last_name}_${item.record_type.replace(/\s+/g, '_')}_${date}.pdf`
                : `Prescription_${patientData.last_name}_${item.medication.replace(/\s+/g, '_')}_${date}.pdf`;
            
            const canShare = await Sharing.isAvailableAsync();
            if (canShare) {
                // Share the generated PDF file URI
                await Sharing.shareAsync(uri, {
                    mimeType: 'application/pdf',
                    dialogTitle: `Download ${type === 'record' ? 'Health Record' : 'Prescription'}`,
                    UTI: 'com.adobe.pdf',
                    filename: newFileName,
                });
            } else {
                Alert.alert('Download Error', 'File sharing is not supported on this device. The PDF could not be downloaded.');
            }
        } catch (error: any) {
            Alert.alert('Error', 'Could not generate PDF document. Please check the console for details.');
            console.error('PDF Generation Error:', error);
        } finally {
            setDownloadingId(null);
        }
    };
    // **END MODIFIED FUNCTION**

    const OverviewSection = () => {
        if (!patientData) return null;

        const totalRecords = patientData.health_records.length;
        const activeRx = patientData.prescriptions.filter(p => p.status === 'active').length;
        const totalRx = patientData.prescriptions.length;

        const healthColor = patientData.health_score > 70 ? '#10b981' : patientData.health_score > 30 ? '#f59e0b' : '#ef4444';

        return (
            <ScrollView style={styles.sectionContent} showsVerticalScrollIndicator={false}>
                {/* Health Score */}
                <View style={[styles.healthScoreCard, isDark && styles.healthScoreCardDark]}>
                    <View style={styles.healthScoreHeader}>
                        <View>
                            <Text style={[styles.healthScoreLabel, isDark && styles.textMuted]}>
                                Health Score
                            </Text>
                            <Text style={[styles.healthScoreValue, { color: healthColor }]}>
                                {patientData.health_score}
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
                                { width: `${patientData.health_score}%`, backgroundColor: healthColor },
                            ]}
                        />
                    </View>
                    <Text style={[styles.healthScoreStatus, { color: healthColor }]}>
                        {patientData.health_score > 70 ? 'Excellent Health' : patientData.health_score > 30 ? 'Moderate' : 'Needs Attention'}
                    </Text>
                </View>

                {/* Stats */}
                <Text style={[styles.sectionTitle, isDark && styles.textLight]}>Medical Summary</Text>
                <View style={styles.statsGrid}>
                    <StatCard
                        icon="document-text-outline"
                        label="Total Records"
                        value={totalRecords}
                        color="#8b5cf6"
                        delay={0}
                        isDark={isDark}
                    />
                    <StatCard
                        icon="medical-outline"
                        label="Active Prescriptions"
                        value={activeRx}
                        color="#10b981"
                        delay={100}
                        isDark={isDark}
                    />
                    <StatCard
                        icon="receipt-outline"
                        label="Total Prescriptions"
                        value={totalRx}
                        color="#f59e0b"
                        delay={200}
                        isDark={isDark}
                    />
                    <StatCard
                        icon="heart-outline"
                        label="Health Score"
                        value={patientData.health_score}
                        color={healthColor}
                        delay={300}
                        isDark={isDark}
                    />
                </View>

                {/* Patient Info */}
                <Text style={[styles.sectionTitle, isDark && styles.textLight]}>Patient Information</Text>
                <View style={[styles.infoCard, isDark && styles.infoCardDark]}>
                    <View style={styles.infoRow}>
                        <Ionicons name="person-outline" size={18} color={isDark ? '#9ca3af' : '#6b7280'} />
                        <Text style={[styles.infoText, isDark && styles.textLight]}>
                            {patientData.first_name} {patientData.last_name}
                        </Text>
                    </View>
                    <View style={styles.infoRow}>
                        <Ionicons name="mail-outline" size={18} color={isDark ? '#9ca3af' : '#6b7280'} />
                        <Text style={[styles.infoText, isDark && styles.textLight]}>{patientData.email}</Text>
                    </View>
                    <View style={styles.infoRow}>
                        <Ionicons name="finger-print-outline" size={18} color={isDark ? '#9ca3af' : '#6b7280'} />
                        <Text style={[styles.infoText, isDark && styles.textLight]}>ID: {patientData.readable_id}</Text>
                    </View>
                    <View style={styles.infoRow}>
                        <Ionicons name="transgender-outline" size={18} color={isDark ? '#9ca3af' : '#6b7280'} />
                        <Text style={[styles.infoText, isDark && styles.textLight]}>{patientData.gender || 'Not specified'}</Text>
                    </View>
                </View>
            </ScrollView>
        );
    };

    const RecordsSection = () => {
        if (!patientData) return null;

        return (
            <ScrollView style={styles.sectionContent} showsVerticalScrollIndicator={false}>
                {patientData.health_records.length === 0 ? (
                    <View style={styles.emptyState}>
                        <Ionicons name="document-text-outline" size={48} color={isDark ? '#4b5563' : '#d1d5db'} />
                        <Text style={[styles.emptyText, isDark && styles.textMuted]}>No health records found</Text>
                    </View>
                ) : (
                    patientData.health_records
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
                                    {new Date(record.record_date).toLocaleDateString('en-US', { dateStyle: 'long' })}
                                </Text>
                                <Text style={[styles.cardDescription, isDark && styles.textMuted]} numberOfLines={3}>
                                    {record.details}
                                </Text>
                                <TouchableOpacity
                                    style={styles.downloadButton}
                                    onPress={() => downloadDocument('record', record)}
                                    disabled={downloadingId === record.id}
                                >
                                    {downloadingId === record.id ? (
                                        <ActivityIndicator size="small" color="#8b5cf6" />
                                    ) : (
                                        <>
                                            <Ionicons name="download-outline" size={16} color="#8b5cf6" />
                                            <Text style={styles.downloadText}>Download PDF</Text>
                                        </>
                                    )}
                                </TouchableOpacity>
                            </View>
                        ))
                )}
            </ScrollView>
        );
    };

    const PrescriptionsSection = () => {
        if (!patientData) return null;

        return (
            <ScrollView style={styles.sectionContent} showsVerticalScrollIndicator={false}>
                {patientData.prescriptions.length === 0 ? (
                    <View style={styles.emptyState}>
                        <Ionicons name="medical-outline" size={48} color={isDark ? '#4b5563' : '#d1d5db'} />
                        <Text style={[styles.emptyText, isDark && styles.textMuted]}>No prescriptions found</Text>
                    </View>
                ) : (
                    patientData.prescriptions
                        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
                        .map((rx) => {
                            const statusColor = rx.status === 'active' ? '#10b981' : rx.status === 'completed' ? '#3b82f6' : '#6b7280';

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
                                    {rx.doctors && (
                                        <Text style={[styles.cardDescription, isDark && styles.textMuted]}>
                                            Dr. {rx.doctors.first_name} {rx.doctors.last_name}
                                        </Text>
                                    )}
                                    <Text style={[styles.cardDescription, isDark && styles.textMuted]}>
                                        Prescribed: {new Date(rx.created_at).toLocaleDateString()}
                                    </Text>
                                    <TouchableOpacity
                                        style={[
                                            styles.downloadButton, 
                                            { borderColor: statusColor + '70' },
                                            rx.status === 'inactive' && styles.downloadButtonDisabled  // Add disabled style
                                        ]}
                                        onPress={() => downloadDocument('prescription', rx)}
                                        disabled={downloadingId === rx.id || rx.status === 'inactive'}  // Disable if inactive
                                    >
                                    {downloadingId === rx.id ? (
                                        <ActivityIndicator size="small" color={statusColor} />
                                    ) : rx.status === 'inactive' ? (
                                        <>
                                            <Ionicons name="lock-closed-outline" size={16} color="#6b7280" />
                                            <Text style={[styles.downloadText, { color: '#6b7280' }]}>Locked</Text>
                                        </>
                                    ) : (
                                        <>
                                            <Ionicons name="download-outline" size={16} color={statusColor} />
                                            <Text style={[styles.downloadText, { color: statusColor }]}>Download PDF</Text>
                                        </>
                                    )}
                                    </TouchableOpacity>
                                </View>
                            );
                        })
                )}
            </ScrollView>
        );
    };

    const renderContent = () => {
        switch (activeTab) {
            case 'overview':
                return <OverviewSection />;
            case 'records':
                return <RecordsSection />;
            case 'prescriptions':
                return <PrescriptionsSection />;
            default:
                return null;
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
                                Medical History
                            </Text>
                            <Text style={[styles.headerSubtitle, isDark && styles.textMuted]}>
                                Your complete health records
                            </Text>
                        </View>
                    </View>
                </View>

                {loading ? (
                    <View style={styles.loadingContainer}>
                        <ActivityIndicator size="large" color="#4f1fc0" />
                        <Text style={[styles.loadingText, isDark && styles.textMuted]}>
                            Loading medical history...
                        </Text>
                    </View>
                ) : !patientData ? (
                    <View style={styles.loadingContainer}>
                        <Ionicons name="alert-circle-outline" size={64} color="#ef4444" />
                        <Text style={[styles.errorText, isDark && styles.textLight]}>
                            Could not load data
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
                                    >
                                        <Ionicons
                                            name={tab.icon}
                                            size={18}
                                            color={activeTab === tab.key ? (tab.key === 'prescriptions' ? '#10b981' : '#4f1fc0') : (isDark ? '#9ca3af' : '#6b7280')}
                                        />
                                        <Text
                                            style={[
                                                styles.tabText,
                                                activeTab === tab.key && styles.tabTextActive,
                                                isDark && styles.textLight,
                                                activeTab === tab.key && { color: tab.key === 'prescriptions' ? '#10b981' : '#4f1fc0' },
                                            ]}
                                        >
                                            {tab.label}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </ScrollView>
                        </View>

                        {/* Content */}
                        <View style={styles.contentArea}>
                            {renderContent()}
                        </View>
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
        backgroundColor: '#111827',
    },
    // Header Styles
    header: {
        padding: 16,
        paddingBottom: 8,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderBottomWidth: 1,
        borderBottomColor: '#e5e7eb',
    },
    headerDark: {
        borderBottomColor: '#374151',
    },
    headerLeft: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    backButton: {
        paddingRight: 15,
    },
    headerTitle: {
        fontSize: 22,
        fontWeight: 'bold',
        color: '#1f2937',
    },
    headerSubtitle: {
        fontSize: 14,
        color: '#6b7280',
    },
    textLight: {
        color: '#f9fafb',
    },
    textMuted: {
        color: '#9ca3af',
    },

    // Loading/Error
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    loadingText: {
        marginTop: 10,
        fontSize: 16,
        color: '#6b7280',
    },
    errorText: {
        marginTop: 10,
        fontSize: 18,
        fontWeight: '500',
        color: '#ef4444',
    },

    // Tab Bar Styles
    tabBar: {
        flexDirection: 'row',
        backgroundColor: '#fff',
        borderBottomWidth: 1,
        borderBottomColor: '#e5e7eb',
    },
    tabBarDark: {
        backgroundColor: '#1f2937',
        borderBottomColor: '#374151',
    },
    tabBarContent: {
        paddingHorizontal: 10,
    },
    tab: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        paddingHorizontal: 15,
        borderBottomWidth: 2,
        borderBottomColor: 'transparent',
        marginRight: 5,
    },
    tabDark: {
        borderBottomColor: 'transparent',
    },
    tabActive: {
        borderBottomColor: '#4f1fc0',
    },
    tabActiveDark: {
        borderBottomColor: '#8b5cf6',
    },
    tabText: {
        marginLeft: 5,
        fontSize: 15,
        fontWeight: '600',
        color: '#6b7280',
    },
    tabTextActive: {
        fontWeight: '700',
    },

    // Content
    contentArea: {
        flex: 1,
        padding: 0,
    },
    sectionContent: {
        padding: 16,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: '#1f2937',
        marginTop: 20,
        marginBottom: 10,
    },

    // Overview Styles
    healthScoreCard: {
        backgroundColor: '#fff',
        borderRadius: 12,
        padding: 20,
        marginBottom: 20,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
        elevation: 1,
    },
    healthScoreCardDark: {
        backgroundColor: '#1f2937',
        shadowColor: '#fff',
        shadowOpacity: 0.05,
    },
    healthScoreHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 15,
    },
    healthScoreLabel: {
        fontSize: 14,
        color: '#6b7280',
        fontWeight: '600',
    },
    healthScoreValue: {
        fontSize: 40,
        fontWeight: 'bold',
        marginTop: 5,
    },
    healthScoreMax: {
        fontSize: 18,
        color: '#9ca3af',
        fontWeight: 'normal',
    },
    healthScoreBadge: {
        width: 60,
        height: 60,
        borderRadius: 30,
        justifyContent: 'center',
        alignItems: 'center',
    },
    healthScoreBar: {
        height: 6,
        backgroundColor: '#e5e7eb',
        borderRadius: 3,
        marginBottom: 10,
        overflow: 'hidden',
    },
    healthScoreBarDark: {
        backgroundColor: '#374151',
    },
    healthScoreProgress: {
        height: '100%',
        borderRadius: 3,
    },
    healthScoreStatus: {
        fontSize: 14,
        fontWeight: '600',
    },
    statsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        marginBottom: 20,
    },
    statCard: {
        width: (width - 48) / 2, // 48 = 16*2 padding + 16 space between
        backgroundColor: '#fff',
        borderRadius: 10,
        padding: 15,
        marginBottom: 16,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
        elevation: 1,
    },
    statCardDark: {
        backgroundColor: '#1f2937',
        shadowColor: '#fff',
        shadowOpacity: 0.05,
    },
    statIconContainer: {
        width: 36,
        height: 36,
        borderRadius: 18,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 10,
    },
    statValue: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#1f2937',
    },
    statLabel: {
        fontSize: 12,
        color: '#6b7280',
        marginTop: 2,
    },
    infoCard: {
        backgroundColor: '#fff',
        borderRadius: 12,
        padding: 15,
        marginBottom: 30,
        borderLeftWidth: 4,
        borderLeftColor: '#f59e0b',
    },
    infoCardDark: {
        backgroundColor: '#1f2937',
        borderLeftColor: '#f59e0b',
    },
    infoRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 8,
    },
    infoText: {
        marginLeft: 10,
        fontSize: 16,
        color: '#1f2937',
    },

    // Records/Prescriptions Styles
    card: {
        backgroundColor: '#fff',
        borderRadius: 12,
        padding: 16,
        marginBottom: 12,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
        elevation: 1,
        borderLeftWidth: 4,
        borderLeftColor: '#8b5cf6',
    },
    cardDark: {
        backgroundColor: '#1f2937',
        borderLeftColor: '#8b5cf6',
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
        flexShrink: 1,
    },
    cardTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: '#1f2937',
        marginLeft: 8,
    },
    cardDetail: {
        fontSize: 14,
        color: '#6b7280',
        marginBottom: 5,
    },
    cardDescription: {
        fontSize: 14,
        color: '#6b7280',
        marginBottom: 10,
    },
    statusBadge: {
        borderRadius: 20,
        paddingVertical: 4,
        paddingHorizontal: 8,
        marginLeft: 10,
    },
    statusText: {
        fontSize: 12,
        fontWeight: '700',
        textTransform: 'capitalize',
    },
    downloadButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 10,
        marginTop: 10,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#8b5cf670',
        backgroundColor: 'transparent',
    },
    downloadText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#8b5cf6',
        marginLeft: 5,
    },
    downloadButtonDisabled: {
        borderWidth: 1,
        // borderColor: '#d1d5db',
    },
    emptyState: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 50,
        marginBottom: 100,
        opacity: 0.5,
    },
    emptyText: {
        marginTop: 10,
        fontSize: 16,
        color: '#9ca3af',
    },
});