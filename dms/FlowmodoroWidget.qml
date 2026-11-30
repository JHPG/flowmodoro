import QtQuick
import qs.Common
import qs.Services
import qs.DCommon.Widgets
import qs.Modules.Plugins
import "components"

// Bar pill + popout, one per bar per monitor. The timer lives in the daemon;
// this file only shows it and forwards actions.
PluginComponent {
    id: root

    pluginId: "flowmodoro"
    pluginService: PluginService
    layerNamespacePlugin: "flowmodoro"

    readonly property var daemon: PluginService.pluginDaemonInstances[pluginId] ?? null
    readonly property bool idle: !daemon || daemon.phase.kind === "idle"
    readonly property string panelText: daemon ? daemon.panelText : ""
    readonly property string iconSource: Qt.resolvedUrl("assets/bar-icon.svg")

    // idle shows the icon alone; a phase adds its clock
    horizontalBarPill: Component {
        Row {
            spacing: Theme.spacingXS

            DSVGIcon {
                anchors.verticalCenter: parent.verticalCenter
                source: root.iconSource
                size: root.iconSize
                colorOverride: Theme.widgetIconColor
            }

            StyledText {
                visible: !root.idle
                anchors.verticalCenter: parent.verticalCenter
                text: root.panelText
                font.pixelSize: root.textSize
                font.features: { "tnum": 1 }
                color: Theme.widgetTextColor
            }
        }
    }

    verticalBarPill: Component {
        Column {
            spacing: Theme.spacingXS

            DSVGIcon {
                anchors.horizontalCenter: parent.horizontalCenter
                source: root.iconSource
                size: root.iconSize
                colorOverride: Theme.widgetIconColor
            }

            StyledText {
                visible: !root.idle
                anchors.horizontalCenter: parent.horizontalCenter
                text: root.panelText
                font.pixelSize: root.textSize * 0.85
                color: Theme.widgetTextColor
            }
        }
    }

    popoutWidth: 360
    popoutHeight: 560

    popoutContent: Component {
        Item {
            id: pane

            property var closePopout: null
            property var parentPopout: null
            readonly property bool shown: parentPopout ? parentPopout.shouldBeVisible : true

            width: parent ? parent.width : root.popoutWidth
            implicitHeight: content.implicitHeight

            // every opening starts on the Timer tab, with today's date
            onShownChanged: if (shown) {
                tabs.currentIndex = 0;
                root.daemon?.touch();
            }

            Column {
                id: content
                // the popout host already pads its content
                width: parent.width
                spacing: Theme.spacingL

                DTabBar {
                    id: tabs
                    width: parent.width
                    showIcons: false
                    model: [({
                                "text": I18n.trFor("flowmodoro", "Timer")
                            }), ({
                                "text": I18n.trFor("flowmodoro", "Stats")
                            })]
                    onTabClicked: index => currentIndex = index
                }

                TimerTab {
                    visible: tabs.currentIndex === 0
                    width: parent.width
                    daemon: root.daemon
                }

                StatsTab {
                    visible: tabs.currentIndex === 1
                    width: parent.width
                    daemon: root.daemon
                }
            }
        }
    }
}
