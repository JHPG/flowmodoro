import QtQuick
import qs.Common
import qs.DCommon.Widgets
import "../Flowmodoro.js" as F

// The Timer tab: the phase title, the clock (click a part to fix it), a caption
// and the phase's actions. Everything shown comes from the daemon's reading.
Column {
    id: root

    property var daemon: null
    readonly property var reading: daemon ? daemon.reading : F.read(F.IDLE, 0)
    readonly property string phaseKind: daemon ? daemon.phase.kind : "idle"

    // part being edited: its unit in seconds, 0 for none
    property int editingUnit: 0
    property string typed: ""
    readonly property var typedValue: editingUnit > 0 ? F.parsePart(reading.clock, editingUnit, typed) : null

    function startEdit(unit) {
        typed = "";
        editingUnit = unit;
    }

    // a value the clock can't hold keeps the editor open to be fixed
    function confirmEdit() {
        if (typedValue === null || !daemon)
            return;
        daemon.setPart(editingUnit, typedValue);
        editingUnit = 0;
    }

    function cancelEdit() {
        editingUnit = 0;
    }

    function titleText(key) {
        switch (key) {
        case "focus":
            return I18n.trFor("flowmodoro", "Focus");
        case "break":
            return I18n.trFor("flowmodoro", "Break");
        default:
            return I18n.trFor("flowmodoro", "Ready");
        }
    }

    function detailText(r) {
        const t = F.fmt(r.detailTime);
        switch (r.detail) {
        case "earned":
            return I18n.trFor("flowmodoro", "Break earned: %1").arg(t);
        case "rest":
            return I18n.trFor("flowmodoro", "Rest · %1 so far").arg(t);
        case "late":
            return I18n.trFor("flowmodoro", "Late by: %1").arg(t);
        default:
            return I18n.trFor("flowmodoro", "Focus as long as you like; break = focus ÷ %1").arg(F.BREAK_RATIO);
        }
    }

    // Stop reads as "Reset" mid-session and "End break" during a break
    function actionLabel(action) {
        switch (action) {
        case "start":
            return I18n.trFor("flowmodoro", "Start focus");
        case "takeBreak":
            return I18n.trFor("flowmodoro", "Take a break");
        default:
            return phaseKind === "break" ? I18n.trFor("flowmodoro", "End break") : I18n.trFor("flowmodoro", "Reset");
        }
    }

    // a phase change from elsewhere (another monitor's popout) ends an edit
    onPhaseKindChanged: cancelEdit()

    spacing: Theme.spacingM

    StyledText {
        anchors.horizontalCenter: parent.horizontalCenter
        text: root.titleText(root.reading.title)
        font.pixelSize: Theme.fontSizeLarge
        font.weight: Font.Medium
        color: Theme.surfaceText
    }

    readonly property var clockParts: F.parts(reading.clock)

    Row {
        id: clock
        anchors.horizontalCenter: parent.horizontalCenter
        height: Theme.fontSizeDisplay * 1.5

        // keyed by count, not by the parts themselves: a new array every tick
        // would rebuild the delegates and drop an edit in progress
        Repeater {
            model: root.clockParts.length

            Row {
                id: part
                required property int index
                readonly property int unit: root.clockParts[index] ? root.clockParts[index][0] : 1
                readonly property bool editing: root.editingUnit === unit
                // the leftmost part can take up to 4 digits (1439 minutes)
                readonly property real fieldWidth: Theme.fontSizeDisplay * (index === 0 ? 3 : 2)
                height: clock.height

                StyledText {
                    visible: part.index > 0
                    anchors.verticalCenter: parent.verticalCenter
                    text: ":"
                    font.pixelSize: Theme.fontSizeDisplay
                    color: Theme.surfaceText
                    isMonospace: true
                }

                StyledText {
                    visible: !part.editing
                    anchors.verticalCenter: parent.verticalCenter
                    text: root.clockParts[part.index] ? root.clockParts[part.index][1] : ""
                    font.pixelSize: Theme.fontSizeDisplay
                    color: partMouse.containsMouse ? Theme.primary : Theme.surfaceText
                    isMonospace: true

                    MouseArea {
                        id: partMouse
                        anchors.fill: parent
                        enabled: root.reading.editable
                        hoverEnabled: true
                        cursorShape: Qt.PointingHandCursor
                        onClicked: root.startEdit(part.unit)
                    }
                }

                // the edit field takes the part's place, so the clock doesn't jump
                Loader {
                    active: part.editing
                    visible: active
                    anchors.verticalCenter: parent.verticalCenter
                    width: active ? part.fieldWidth : 0
                    sourceComponent: DTextField {
                        width: part.fieldWidth
                        font.pixelSize: Theme.fontSizeXLarge
                        placeholderText: root.clockParts[part.index] ? root.clockParts[part.index][1] : ""
                        isError: text.length > 0 && root.typedValue === null
                        onTextChanged: root.typed = text
                        onAccepted: root.confirmEdit()
                        Keys.onEscapePressed: event => {
                            root.cancelEdit();
                            event.accepted = true;
                        }
                        Component.onCompleted: forceActiveFocus()
                    }
                }
            }
        }

        DActionButton {
            visible: root.editingUnit > 0
            anchors.verticalCenter: parent.verticalCenter
            iconName: "check"
            enabled: root.typedValue !== null
            onClicked: root.confirmEdit()
        }
    }

    StyledText {
        width: parent.width
        horizontalAlignment: Text.AlignHCenter
        wrapMode: Text.WordWrap
        text: root.detailText(root.reading)
        font.pixelSize: Theme.fontSizeSmall
        color: root.reading.detail === "late" ? Theme.error : Theme.surfaceVariantText
    }

    Row {
        anchors.horizontalCenter: parent.horizontalCenter
        spacing: Theme.spacingS

        Repeater {
            model: root.reading.buttons

            DButton {
                required property string modelData
                text: root.actionLabel(modelData)
                variant: modelData === root.reading.primary ? "filled" : "tonal"
                onClicked: {
                    root.cancelEdit();
                    root.daemon?.act(modelData);
                }
            }
        }
    }
}
