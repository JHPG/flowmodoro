import QtQuick
import qs.Common
import qs.DCommon.Widgets
import "../Flowmodoro.js" as F

// The Stats tab: today's focus in a hero card, stat tiles, and bars for the
// last seven days. The daemon keeps the summary live as the history changes.
Column {
    id: root

    property var daemon: null
    readonly property var s: daemon ? daemon.summary : F.summarize([], null, 0)
    readonly property real weekMax: Math.max.apply(null, s.week.map(d => d.focus))
    readonly property bool weekHasFocus: weekMax > 0

    function weekday(i) {
        return [I18n.trFor("flowmodoro", "Mon"), I18n.trFor("flowmodoro", "Tue"), I18n.trFor("flowmodoro", "Wed"), I18n.trFor("flowmodoro", "Thu"), I18n.trFor("flowmodoro", "Fri"), I18n.trFor("flowmodoro", "Sat"), I18n.trFor("flowmodoro", "Sun")][i];
    }

    spacing: Theme.spacingM

    component Card: Rectangle {
        default property alias content: body.data
        width: parent.width
        height: body.implicitHeight + Theme.spacingM * 2
        radius: Theme.cornerRadius
        color: Theme.surfaceContainerHigh

        Column {
            id: body
            anchors.fill: parent
            anchors.margins: Theme.spacingM
            spacing: Theme.spacingXS
        }
    }

    component Caption: StyledText {
        font.pixelSize: Theme.fontSizeSmall
        color: Theme.surfaceVariantText
    }

    component Tile: Card {
        id: tile
        property string label
        property string value
        property var notes: []
        width: (root.width - Theme.spacingS) / 2

        Caption {
            text: tile.label
        }
        StyledText {
            text: tile.value
            font.pixelSize: Theme.fontSizeXLarge
            color: Theme.surfaceText
        }
        Repeater {
            model: tile.notes
            Caption {
                required property string modelData
                text: modelData
            }
        }
    }

    Card {
        Caption {
            anchors.horizontalCenter: parent.horizontalCenter
            text: I18n.trFor("flowmodoro", "Focus today")
        }
        StyledText {
            anchors.horizontalCenter: parent.horizontalCenter
            text: F.fmt(root.s.todayFocus)
            font.pixelSize: Theme.fontSizeDisplay
            color: Theme.surfaceText
            isMonospace: true
        }
        Caption {
            visible: root.s.sessions === 0
            anchors.horizontalCenter: parent.horizontalCenter
            text: I18n.trFor("flowmodoro", "No focus yet")
        }
    }

    Caption {
        text: I18n.trFor("flowmodoro", "Today")
    }

    Flow {
        width: parent.width
        spacing: Theme.spacingS

        Tile {
            label: I18n.trFor("flowmodoro", "Sessions")
            value: String(root.s.sessions)
        }
        Tile {
            label: I18n.trFor("flowmodoro", "Average")
            value: F.fmt(root.s.avg)
        }
        Tile {
            label: I18n.trFor("flowmodoro", "Longest")
            value: F.fmt(root.s.longest)
        }
        Tile {
            label: I18n.trFor("flowmodoro", "Breaks taken")
            value: F.fmt(root.s.taken)
            notes: {
                const n = [I18n.trFor("flowmodoro", "Break earned: %1").arg(F.fmt(root.s.earned))];
                if (root.s.late > 0)
                    n.push(I18n.trFor("flowmodoro", "%1 late · +%2").arg(root.s.late).arg(F.fmt(root.s.lateOver)));
                return n;
            }
        }
    }

    Caption {
        text: I18n.trFor("flowmodoro", "Last 7 days")
    }

    Repeater {
        model: root.s.week

        Row {
            id: bar
            required property var modelData
            required property int index
            readonly property bool isToday: index === 6
            // hide empty days; with no focus all week, keep today's row
            visible: modelData.focus > 0 || (!root.weekHasFocus && isToday)
            width: root.width
            spacing: Theme.spacingS

            StyledText {
                width: 40
                anchors.verticalCenter: parent.verticalCenter
                text: root.weekday(bar.modelData.weekday)
                font.pixelSize: bar.isToday ? Theme.fontSizeMedium : Theme.fontSizeSmall
                font.weight: bar.isToday ? Font.Medium : Font.Normal
                color: bar.isToday ? Theme.surfaceText : Theme.surfaceVariantText
            }

            Rectangle {
                width: bar.width - 40 - 64 - Theme.spacingS * 2
                height: 8
                radius: 4
                anchors.verticalCenter: parent.verticalCenter
                color: Theme.surfaceContainerHighest

                Rectangle {
                    width: root.weekMax > 0 ? parent.width * bar.modelData.focus / root.weekMax : 0
                    height: parent.height
                    radius: parent.radius
                    color: Theme.primary
                }
            }

            Caption {
                width: 64
                anchors.verticalCenter: parent.verticalCenter
                text: F.fmt(bar.modelData.focus)
            }
        }
    }
}
